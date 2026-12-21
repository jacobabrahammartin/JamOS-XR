"""Rapid native-orientation reversals through the real cold boot.
Usage: JAMOS_CHROMIUM=/path/to/chromium python tests/browser-rotation-stress-pass20.py URL
"""
import os
import sys

from playwright.sync_api import sync_playwright


def run(url):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("JAMOS_CHROMIUM"),
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        page = browser.new_page(
            viewport={"width": 805, "height": 333}, device_scale_factor=3, is_mobile=True, has_touch=True,
            user_agent="Mozilla/5.0 (Linux; Android 10; SM-N960U1) AppleWebKit/537.36 "
                       "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
        )
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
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
            # Send reversals immediately. There is no wait for the intermediate
            # orientation prompt, layout commit, transition, or animation frame.
            for index in range(40):
                orient(index % 2 == 0)
            try:
                page.wait_for_function("""() => {
                    const state = window.__JAMOS_VIEWPORT_REPORT__?.();
                    return state?.phase === 'stable' && state.cover === 'hidden'
                        && state.committed.innerWidth === 805 && state.committed.innerHeight === 333;
                }""", timeout=30000)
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
        page.locator("#boot-bios-enter").click()
        burst("BIOS to Welcome handoff")
        page.wait_for_function(
            "window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__.welcomeEntranceState === 'input-ready'", timeout=90000,
        )
        burst("Welcome input")
        assert page.evaluate("window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__.selectionCount") == 1
        assert page.evaluate("window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__.helloHandoffCount") == 1
        page.locator("#boot-enter-btn").click()
        burst("Entering the OS")
        page.wait_for_function("document.documentElement.dataset.jamosEntryUtilities === 'ready'", timeout=90000)
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    run(sys.argv[1])
