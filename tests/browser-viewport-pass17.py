"""Run against a served JamOS site: python tests/browser-viewport-pass17.py http://127.0.0.1:8080/."""
import os
import sys
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright


SECTIONS = ("home", "about", "projects", "skills", "contact", "settings")
FOLDERS = ("unity", "ux", "3d", "curriculum")
LANDSCAPE = (805, 333, "landscapePrimary", 90)
TALL_LANDSCAPE = (805, 392, "landscapePrimary", 90)
PORTRAIT = (383, 720, "portraitPrimary", 0)


def run(site):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("JAMOS_CHROMIUM"),
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        page = browser.new_page(
            viewport={"width": 805, "height": 333},
            is_mobile=True,
            has_touch=True,
            user_agent=(
                "Mozilla/5.0 (Linux; Android 10; SM-N960U1) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
            ),
        )
        page.add_init_script(
            "window.addEventListener('jamos:main-scene-ready', () => window.jamosTestSceneReady = true)"
        )
        page.route("**/*", lambda route: route.abort() if route.request.resource_type == "media" else route.continue_())
        cdp = page.context.new_cdp_session(page)

        def orient(metrics):
            width, height, kind, angle = metrics
            cdp.send("Emulation.setDeviceMetricsOverride", {
                "width": width, "height": height, "deviceScaleFactor": 1, "mobile": True,
                "screenOrientation": {"type": kind, "angle": angle},
            })

        def report():
            return page.evaluate("window.__JAMOS_VIEWPORT_REPORT__?.()")

        def wait(expression, arg=None):
            try:
                page.wait_for_function(expression, arg=arg, timeout=35000)
            except Exception as error:
                raise AssertionError(report()) from error

        def navigate(path):
            page.evaluate("(path) => { location.hash = '#/' + path; }", path)
            wait(
                """path => location.hash === '#/' + path
                    && document.documentElement.dataset.jamosRoute === path.split('/')[0]""",
                path,
            )

        def settled(path, mode, height=LANDSCAPE[1], presentation="windowed"):
            wait(
                """({path, mode, height, presentation}) => {
                    const report = window.__JAMOS_VIEWPORT_REPORT__?.();
                    return report?.phase === 'stable' && report.cover === 'hidden'
                        && report.committed.height === height
                        && report.committed.presentation === presentation
                        && report.layout?.path === path && report.layout?.result === 'valid'
                        && report.layout?.layout === mode && report.layout?.cardLayout === mode;
                }""",
                {"path": path, "mode": mode, "height": height, "presentation": presentation},
            )
            return report()["layout"]

        def block_portrait():
            orient(PORTRAIT)
            wait("""window.__JAMOS_VIEWPORT_REPORT__?.().cover === 'portrait'
                && document.getElementById('orientation-lock')?.textContent.includes('Please Rotate Device')""")

        def restore_landscape(path, mode):
            orient(LANDSCAPE)
            return settled(path, mode)

        def stress_landscape(path, mode):
            block_portrait()
            revision = report()["revision"]
            orient(LANDSCAPE)
            for _ in range(4):
                orient(PORTRAIT)
                orient(LANDSCAPE)
            wait("revision => window.__JAMOS_VIEWPORT_REPORT__().revision > revision", revision)
            return settled(path, mode)

        def switch_layout(mode):
            page.evaluate("document.getElementById('layout-toggle').click()")
            wait("mode => window.__JAMOS_RAIL__?.layout === mode", mode)

        orient(LANDSCAPE)
        page.goto(urljoin(site.rstrip("/") + "/", "?ready#/projects"), wait_until="domcontentloaded", timeout=120000)
        wait("window.jamosTestSceneReady === true")
        settled("projects", "rail")
        switch_layout("grid")
        settled("projects", "grid")

        for folder in FOLDERS:
            path = f"projects/{folder}"
            navigate(path)
            settled(path, "rail")
            block_portrait()
            restore_landscape(path, "rail")
            stress_landscape(path, "rail")
            navigate("projects")
            assert settled("projects", "grid")["row"] > 0, "Back should restore the More row"
            print(f"{path}: Grid → Rail → rotate → Grid and More row")

        for mode in ("grid", "rail"):
            if mode == "rail":
                switch_layout(mode)
            for path in SECTIONS:
                block_portrait()
                navigate(path)
                rotated = restore_landscape(path, mode)
                stressed = stress_landscape(path, mode)
                assert abs(stressed["rootY"] - rotated["rootY"]) < 0.02, (path, mode, rotated, stressed)
                orient(TALL_LANDSCAPE)
                settled(path, mode, TALL_LANDSCAPE[1])
                orient(LANDSCAPE)
                restored = settled(path, mode)
                assert abs(restored["rootY"] - rotated["rootY"]) < 0.02, (path, mode, rotated, restored)
                print(f"{path}: {mode}, navigation under cover and toolbar height round trip")

        navigate("projects")
        settled("projects", "rail")
        page.evaluate("document.documentElement.requestFullscreen()")
        settled("projects", "rail", presentation="fullscreen")
        page.evaluate("document.exitFullscreen()")
        settled("projects", "rail")
        print("projects: fullscreen entry and exit")

        block_portrait()
        orient(LANDSCAPE)
        orient(PORTRAIT)
        navigate("about")
        restore_landscape("about", "rail")
        print("about: latest route wins an interrupted rotation")
        browser.close()


if __name__ == "__main__":
    run(sys.argv[1])
