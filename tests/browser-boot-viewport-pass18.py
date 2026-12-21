"""Test the real cold boot on a served JamOS site with Chromium mobile emulation.

Usage: python tests/browser-boot-viewport-pass18.py http://127.0.0.1:8080/
"""
import os
import sys

from playwright.sync_api import sync_playwright


PORTRAIT = (383, 720, "portraitPrimary", 0)
LANDSCAPE = (805, 333, "landscapePrimary", 90)
SHORT_LANDSCAPE = (805, 265, "landscapePrimary", 90)
BIOS_PROMPT = "#boot-bios-enter"
WELCOME_INPUT = "#boot-user-input"
WELCOME_ENTER = "#boot-enter-btn"


def run(url):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("JAMOS_CHROMIUM"),
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        page = browser.new_page(
            viewport={"width": 805, "height": 333}, device_scale_factor=3, is_mobile=True, has_touch=True,
            user_agent=(
                "Mozilla/5.0 (Linux; Android 10; SM-N960U1) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
            ),
        )
        cdp = page.context.new_cdp_session(page)

        def orient(metrics):
            width, height, kind, angle = metrics
            cdp.send("Emulation.setDeviceMetricsOverride", {
                "width": width, "height": height, "deviceScaleFactor": 3, "mobile": True,
                "screenOrientation": {"type": kind, "angle": angle},
            })

        def wait(expression, arg=None):
            try:
                page.wait_for_function(expression, arg=arg, timeout=90000)
            except Exception as error:
                diagnostics = page.evaluate("""() => ({
                    viewport: window.__JAMOS_VIEWPORT_REPORT__?.(),
                    phase: window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__?.phase,
                    welcome: window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__?.welcomeEntranceState,
                })""")
                raise AssertionError(diagnostics) from error

        def stable(height):
            wait("""height => {
                const report = window.__JAMOS_VIEWPORT_REPORT__?.();
                return report?.phase === 'stable' && report.cover === 'hidden'
                    && report.committed.height === height;
            }""", height)

        def bounds(selector):
            return page.locator(selector).evaluate("""node => {
                const rect = node.getBoundingClientRect();
                return { top: rect.top, bottom: rect.bottom, height: rect.height };
            }""")

        def check_visible(selector, height):
            box = bounds(selector)
            assert box["height"] > 0 and box["top"] >= -1 and box["bottom"] <= height + 1, (selector, box)
            return box

        def block_portrait():
            orient(PORTRAIT)
            wait("window.__JAMOS_VIEWPORT_REPORT__?.().cover === 'portrait'")

        # Start portrait on a fresh page. The app is allowed to prepare its
        # startup assets behind the orientation cover.
        orient(PORTRAIT)
        page.goto(url, wait_until="domcontentloaded", timeout=150000)
        block_portrait()
        orient(LANDSCAPE)
        stable(LANDSCAPE[1])
        wait("window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__?.phase === 'waiting-for-selection'")
        initial = check_visible(BIOS_PROMPT, LANDSCAPE[1])

        # Both boxes can report landscape while the CSS canvas is still much
        # taller than the visible window. BIOS controls use the visible bounds.
        page.evaluate("document.getElementById('app').style.height = '555px'")
        stable(555)
        check_visible(BIOS_PROMPT, LANDSCAPE[1])
        logo = check_visible("#boot-bios-logo-host", LANDSCAPE[1])
        assert logo["height"] < LANDSCAPE[1] * .52, logo

        # A coherent visual viewport can shrink as the browser toolbar changes
        # without a matching change to either layout box.
        page.evaluate("""() => {
            Object.defineProperties(visualViewport, {
                height: {configurable: true, get: () => 265},
                offsetTop: {configurable: true, get: () => 12},
            });
            visualViewport.dispatchEvent(new Event('resize'));
        }""")
        wait("window.__JAMOS_VIEWPORT_REPORT__()?.committed?.startup?.bottom === 277")
        check_visible(BIOS_PROMPT, 277)
        assert bounds("#boot-bios-logo-host")["top"] >= 12
        page.evaluate("""() => {
            delete visualViewport.height;
            delete visualViewport.offsetTop;
            document.getElementById('app').style.removeProperty('height');
            visualViewport.dispatchEvent(new Event('resize'));
        }""")
        stable(LANDSCAPE[1])

        block_portrait()
        orient(LANDSCAPE)
        stable(LANDSCAPE[1])
        assert abs(check_visible(BIOS_PROMPT, LANDSCAPE[1])["bottom"] - initial["bottom"]) < 3

        # Simulate a stale visual viewport report during the BIOS crossfade.
        # The document and canvas have already reached landscape.
        page.evaluate("""() => {
            const boot = document.querySelector('.boot-login-ui');
            const handoff = new MutationObserver(() => {
                if (!boot.classList.contains('bios-handoff')) return;
                const { top, bottom, height } = document.querySelector('#boot-bios-logo-host').getBoundingClientRect();
                window.jamosTestHandoffBounds = { top, bottom, height };
                handoff.disconnect();
            });
            handoff.observe(boot, { attributes: true, attributeFilter: ['class'] });
            Object.defineProperties(visualViewport, {
                width: {configurable: true, get: () => 383},
                height: {configurable: true, get: () => 720},
                offsetTop: {configurable: true, get: () => 120},
            });
            visualViewport.dispatchEvent(new Event('resize'));
        }""")
        page.locator(BIOS_PROMPT).click()
        wait("window.jamosTestHandoffBounds")
        logo = page.evaluate("window.jamosTestHandoffBounds")
        assert 0 <= logo["top"] < logo["bottom"] <= LANDSCAPE[1], logo
        assert logo["height"] < LANDSCAPE[1] * .52, logo

        wait("window.__JAMOS_BOOT_BIOS_DIAGNOSTICS__?.welcomeEntranceState === 'input-ready'")
        wait("""Math.abs(parseFloat(getComputedStyle(document.querySelector('.boot-controls-wrap')).opacity) - 1) < .01""")
        check_visible(WELCOME_INPUT, LANDSCAPE[1])
        original = check_visible(WELCOME_ENTER, LANDSCAPE[1])
        block_portrait()
        orient(SHORT_LANDSCAPE)
        stable(SHORT_LANDSCAPE[1])
        check_visible(WELCOME_INPUT, SHORT_LANDSCAPE[1])
        check_visible(WELCOME_ENTER, SHORT_LANDSCAPE[1])
        orient(LANDSCAPE)
        stable(LANDSCAPE[1])
        assert abs(check_visible(WELCOME_ENTER, LANDSCAPE[1])["bottom"] - original["bottom"]) < 3

        page.evaluate("""() => {
            ['width', 'height', 'offsetTop'].forEach(key => delete visualViewport[key]);
        }""")
        page.evaluate("document.documentElement.requestFullscreen()")
        wait("window.__JAMOS_VIEWPORT_REPORT__?.().committed?.presentation === 'fullscreen'")
        stable(LANDSCAPE[1])
        check_visible(WELCOME_ENTER, LANDSCAPE[1])
        page.evaluate("document.exitFullscreen()")
        wait("window.__JAMOS_VIEWPORT_REPORT__?.().committed?.presentation === 'windowed'")
        stable(LANDSCAPE[1])
        check_visible(WELCOME_ENTER, LANDSCAPE[1])

        page.locator(WELCOME_ENTER).click()
        wait("document.documentElement.dataset.jamosEntryUtilities === 'ready'")
        assert not page.locator(".boot-login-ui").count()
        print("Passed cold portrait boot, clipped BIOS viewport, rotation and handoff, Welcome rotation, short landscape, fullscreen, and system entry.")
        browser.close()


if __name__ == "__main__":
    run(sys.argv[1])
