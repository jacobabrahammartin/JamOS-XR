"""Rapid native-orientation reversals through the real cold boot.
Usage: JAMOS_CHROMIUM=/path/to/chromium python tests/browser-rotation-stress-pass20.py URL
"""
import os
import sys

from playwright.sync_api import sync_playwright


NOTE9_UA = ("Mozilla/5.0 (Linux; Android 10; SM-N960U1) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")


def assert_entry_controls_deferred(page):
    assert not page.locator("#layout-toggle").is_visible()
    assert page.locator("#layout-toggle").is_disabled()
    assert not page.locator("#badge-gif").is_visible()
    assert page.locator("#badge-gif").get_attribute("src") is None


def check_first_paint(browser, url, user_agent, mobile, should_cover):
    page = browser.new_page(
        viewport={"width": 383, "height": 720}, is_mobile=mobile, has_touch=mobile,
        user_agent=user_agent,
    )
    # The markup and critical styles must paint without the main JS module.
    page.route("**/src/main.js?*", lambda route: route.abort())
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("performance.getEntriesByName('first-contentful-paint').length > 0"
                           if should_cover else "document.readyState !== 'loading'")
    assert page.locator("#orientation-lock").is_visible() is should_cover
    assert_entry_controls_deferred(page)
    if should_cover:
        assert page.get_by_role("heading", name="Please Rotate Device").is_visible()
        cdp = page.context.new_cdp_session(page)
        cdp.send("Emulation.setDeviceMetricsOverride", {
            "width": 805, "height": 333, "deviceScaleFactor": 1, "mobile": True,
            "screenOrientation": {"type": "landscapePrimary", "angle": 90},
        })
        page.wait_for_function("document.documentElement.dataset.jamosOrientationCover === 'restoring'")
        assert page.get_by_role("heading", name="Restoring landscape").is_visible()
        assert_entry_controls_deferred(page)
    page.close()


def run(url):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("JAMOS_CHROMIUM"),
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        check_first_paint(browser, url, NOTE9_UA, True, True)
        check_first_paint(browser, url, None, False, False)
        check_first_paint(browser, url, NOTE9_UA + " OculusBrowser/35.0", True, False)
        print("First paint with main module unavailable: Note 9 prompt, desktop and Quest exemptions", flush=True)
        page = browser.new_page(
            viewport={"width": 805, "height": 333}, device_scale_factor=3, is_mobile=True, has_touch=True,
            user_agent=NOTE9_UA,
        )
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        badge_requests = []
        page.on("request", lambda request: badge_requests.append(request.url)
                if request.url.split("?", 1)[0].endswith("/3dgifmaker82186.gif") else None)
        cdp = page.context.new_cdp_session(page)

        def orient(portrait):
            cdp.send("Emulation.setDeviceMetricsOverride", {
                "width": 383 if portrait else 805, "height": 720 if portrait else 333,
                "deviceScaleFactor": 3, "mobile": True,
                "screenOrientation": {
                    "type": "portraitPrimary" if portrait else "landscapePrimary",
                    "angle": 0 if portrait else 90,
                },
            })

        def burst(label):
            orient(True)
            page.wait_for_function("window.__JAMOS_VIEWPORT_REPORT__?.().cover === 'portrait'")
            revision = page.evaluate("window.__JAMOS_VIEWPORT_REPORT__().revision")
            # Send reversals immediately. There is no wait for the intermediate
            # orientation prompt, layout commit, transition, or animation frame.
            for index in range(41):
                orient(index % 2 != 0)
            try:
                page.wait_for_function("""revision => {
                    const state = window.__JAMOS_VIEWPORT_REPORT__?.();
                    return state?.phase === 'stable' && state.cover === 'hidden'
                        && state.revision > revision
                        && state.committed.innerWidth === 805 && state.committed.innerHeight === 333;
                }""", arg=revision, timeout=30000)
            except Exception as error:
                raise AssertionError(page.evaluate("window.__JAMOS_VIEWPORT_REPORT__?.()")) from error
            geometry = page.evaluate("""() => {
                const nodes = ['#boot-bios-logo-host', '#boot-bios-enter', '#boot-user-input', '#boot-enter-btn'];
                return nodes.map(selector => {
                    const node = document.querySelector(selector);
                    const rect = node?.getBoundingClientRect();
                    const visible = node?.checkVisibility({checkOpacity: true, checkVisibilityCSS: true});
                    return {selector, visible, top: rect?.top, bottom: rect?.bottom};
                });
            }""")
            for item in geometry:
                if item["visible"]:
                    assert item["top"] >= -2 and item["bottom"] <= 335, (label, item)
            print(label, "40 immediate reversals recovered within the viewport", flush=True)

        orient(False)
        page.goto(url, wait_until="domcontentloaded", timeout=150000)
        page.wait_for_function("window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__", timeout=90000)
        burst("Startup loading")
        page.wait_for_function(
            "['logo-enter','prompt-enter','waiting-for-selection'].includes(window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__.phase)",
            timeout=90000,
        )
        burst("BIOS entrance")
        page.wait_for_function(
            "window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__.phase === 'waiting-for-selection'", timeout=90000,
        )
        burst("BIOS selection")
        assert_entry_controls_deferred(page)
        assert not badge_requests, badge_requests
        page.locator("#boot-bios-enter").click()
        burst("BIOS to Welcome handoff")
        page.wait_for_function(
            "window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__.welcomeEntranceState === 'input-ready'", timeout=90000,
        )
        burst("Welcome input")
        assert_entry_controls_deferred(page)
        assert not badge_requests, badge_requests
        assert page.evaluate("window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__.selectionCount") == 1
        assert page.evaluate("window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__.helloHandoffCount") == 1
        page.locator("#boot-enter-btn").click()
        burst("Entering the OS")
        page.wait_for_function("document.documentElement.dataset.jamosEntryUtilities === 'ready'", timeout=90000)
        page.wait_for_function("document.querySelector('#badge-gif').dataset.jamosBadgeImage === 'ready'", timeout=30000)
        assert page.locator("#badge-gif").is_visible()
        toggle = page.locator("#layout-toggle")
        assert toggle.is_visible() and toggle.is_enabled()
        assert toggle.inner_text() == "Switch to Grid"
        before = page.evaluate("window.__JAMOS_WEB_GIF_BADGE_REPORT__().lastMutationAt")
        burst("Running OS")
        assert page.evaluate("window.__JAMOS_WEB_GIF_BADGE_REPORT__().lastMutationAt") == before
        assert len(badge_requests) == 1, badge_requests
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    run(sys.argv[1])
