"""E6: precise engine values, Hungarian rounded display in the real hero panel."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
OUT = Path(os.getenv("SCREENSHOT_DIR", "test-results/e6-locale"))
SAVE = {
    "version": 2, "gold": 1000, "bag": [4], "equipped": [4, -1, -1, -1, -1],
    "upgrades": {"4": 5}, "talents": {"2": 1},
    "settings": {"music": 0, "sound": 0},
}

with sync_playwright() as pw:
    choice = os.getenv("BROWSER", "chromium")
    options = ({"executable_path": os.environ["CHROMIUM_PATH"]}
               if choice == "chromium" and os.getenv("CHROMIUM_PATH") else {})
    with getattr(pw, choice).launch(**options) as browser:
        page = browser.new_page(viewport={"width": 667, "height": 375}, has_touch=True)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.add_init_script(
            'if(!localStorage.getItem("verbogyo"))localStorage.setItem("verbogyo",'
            + json.dumps(json.dumps(SAVE)) + ')'
        )
        try:
            page.goto(URL)
            page.locator("nav button").nth(1).click()
            panel = page.locator(".panel")
            expect(panel).to_be_visible()
            crit = panel.locator("dl > div").filter(has_text="Kritikus esély").locator("dd")
            expect(crit).to_have_text("15%")
            boosted = panel.get_by_role("button", name="Bónuszokkal", exact=True)
            expect(boosted).to_have_attribute("title", "Felszereléssel és adottságokkal")
            boosted.click()
            # 15% innate + 3% talent + 3% × (1 + 5 × 0.055) = 21.825%.
            expect(crit).to_have_text("21,8%")
            precise = page.evaluate("""async () => {
                const store = await import(location.pathname.replace(/\\/?$/, '/') + 'src/store/gameStore.ts');
                return store.stats(store.getState()).crit;
            }""")
            assert abs(precise - 21.825) < 1e-8, precise
            assert not errors, errors
            print(f"{choice}: kritikus esély pontos a motorban, magyarul kerekített a karakterpanelen.")
        except Exception:
            OUT.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(OUT / "failure.png"), animations="disabled")
            raise
