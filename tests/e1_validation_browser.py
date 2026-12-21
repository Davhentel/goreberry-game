"""E1-04: malformed *present* v2 fields must not trigger destructive migration."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
OUT = Path(os.getenv("SCREENSHOT_DIR", "test-results/e1-validation"))


def check(browser, primary, guard, field):
    ctx = browser.new_context(viewport={"width": 667, "height": 375}, has_touch=True, accept_downloads=True)
    errors = []
    try:
        ctx.add_init_script(
            f"""if (window === window.top && location.origin !== 'null' &&
                 localStorage.getItem('e1_validation_seed') === null) {{
                localStorage.setItem('verbogyo', {json.dumps(primary)});
                localStorage.setItem('verbogyo_save_guard', {json.dumps(guard)});
                localStorage.setItem('other-app', 'megmarad');
                localStorage.setItem('e1_validation_seed', '1');
            }}"""
        )
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(URL)
        modal = page.get_by_role("alertdialog", name="Mentés helyreállítása")
        expect(modal).to_be_visible()
        expect(modal).to_contain_text(field)
        before = page.evaluate("""() => ({
            primary: localStorage.verbogyo, guard: localStorage.verbogyo_save_guard,
            other: localStorage.getItem('other-app')
        })""")
        assert before == {"primary": primary, "guard": guard, "other": "megmarad"}, before

        # Use the game's normal settings mutation, not a mocked implementation.
        assert page.evaluate(
            r"""async () => {
                const base = location.pathname.replace(/\/?$/, '/');
                const { updateSettings } = await import(base + 'src/store/gameStore.ts');
                return await updateSettings({numbers:false});
            }"""
        ) is False
        expect(modal).to_be_visible()
        assert page.evaluate("""() => ({
            primary: localStorage.verbogyo, guard: localStorage.verbogyo_save_guard,
            other: localStorage.getItem('other-app')
        })""") == before

        # Recovery export contains the exact invalid and intact byte strings.
        with page.expect_download() as event:
            modal.get_by_role("button", name="Teljes helyreállítási csomag exportálása (JSON)").click()
        bundle = json.loads(Path(event.value.path()).read_text(encoding="utf-8"))
        assert bundle["current"]["raw"] == primary and bundle["current"]["guard"] == guard
        assert any(s["raw"] == primary and s["guard"] == guard for s in bundle["snapshots"])

        # Reload must not normalize the erroneous v2 data either.
        page.reload()
        expect(modal).to_be_visible()
        expect(modal).to_contain_text(field)
        assert page.evaluate("""() => ({
            primary: localStorage.verbogyo, guard: localStorage.verbogyo_save_guard,
            other: localStorage.getItem('other-app')
        })""") == before
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True, exist_ok=True)
        for i, p in enumerate(ctx.pages):
            try:
                p.screenshot(path=OUT / f"{field}-{i}.png", timeout=5000)
            except Exception:
                pass
        raise
    finally:
        ctx.close()


def main():
    valid = json.dumps({"version": 2, "gold": 123456, "rev": 4, "profile": "fixture", "writer": "fixture"})
    with sync_playwright() as pw:
        kind = os.getenv("BROWSER", "chromium")
        path = os.getenv("CHROMIUM_PATH") if kind == "chromium" else None
        browser = getattr(pw, kind).launch(executable_path=path)
        try:
            for fields, field in [({"gold": "500000"}, "gold"), ({"bag": "[0,120,150]"}, "bag")]:
                invalid = json.dumps({"version": 2, "gold": 123456, **fields})
                check(browser, invalid, valid, field)
                check(browser, valid, invalid, field)
                print(f"{kind}: hibás v2 {field} zárolva, mindkét nyers példány megmaradt — PASS")
        finally:
            browser.close()


if __name__ == "__main__":
    main()
