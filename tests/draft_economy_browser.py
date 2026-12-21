"""A megjelenített és levont újrasorsolási ár, valamint a talent élő bekötése."""
import os
import shutil
from playwright.sync_api import sync_playwright


def run(browser, mode, level, talent, gold, expected_price, expected_rank):
    page = browser.new_page(has_touch=True, is_mobile=True, viewport={"width": 667, "height": 375})
    page.set_default_timeout(10000)
    page.add_init_script(
        f"""if (!sessionStorage.getItem('setup')) {{
          localStorage.setItem('verbogyo', JSON.stringify({{
            version: 1, level: {level}, unlocked: 500, gold: {gold},
            talents: [0,0,0,0,0,0,0,0,{talent},1,0,0],
            settings: {{sound: 0, music: 0}},
          }}));
          sessionStorage.setItem('setup', '1');
        }}
        Math.random = () => .695;"""
    )
    page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
    if mode == ".endless":
        page.locator("nav button").nth(7).tap()
        for name in ["Halhatatlanság", "Együtéses ölés"]:
            page.get_by_role("switch", name=name).tap()
        page.get_by_text("10×", exact=True).tap()
        page.get_by_role("button", name="Bezárás").tap()
    page.locator(mode).tap()
    draft = page.locator(".draft")
    draft.wait_for()
    expected = draft.locator(".choices button .rarity").first.inner_text().strip().casefold()
    assert expected == expected_rank.casefold(), (mode, level, expected, expected_rank)
    button = draft.locator(".row button").first
    numbers = "".join(c for c in button.inner_text() if c.isdigit())
    assert int(numbers) == expected_price, (mode, level, numbers, expected_price)
    def current_gold():
        return page.evaluate("navigator.locks.request('verbogyo-save-write', () => JSON.parse(localStorage.verbogyo).gold)")
    if gold >= expected_price:
        button.tap()
        assert current_gold() == gold - expected_price
        draft.locator(".row button").first.wait_for(state="detached")
    else:
        assert button.is_disabled()
        assert current_gold() == gold
    if mode == ".endless":
        for price, balance in [(100, 200), (200, 0)]:
            draft.locator(".choices button").first.tap()
            page.locator(".hud").wait_for()
            draft.wait_for()
            next_reroll = draft.locator(".row button").first
            value = "".join(c for c in next_reroll.inner_text() if c.isdigit())
            assert int(value) == price, (value, price)
            next_reroll.tap()
            assert current_gold() == balance, (current_gold(), balance)
    page.close()


with sync_playwright() as pw:
    path = os.getenv("CHROMIUM_PATH") or shutil.which("chromium")
    with pw.chromium.launch(executable_path=path) as browser:
        run(browser, ".launch", 191, 5, 100, 100, "Epikus")
        run(browser, ".launch", 191, 1, 99, 100, "Ritka")
        run(browser, ".launch", 192, 0, 200, 200, "Ritka")
        run(browser, ".daily", 191, 5, 100, 100, "Epikus")
        run(browser, ".endless", 191, 5, 400, 100, "Epikus")
    print("Az újrasorsolás ára és a Mázlista Hulla súlyozása a böngészőben is rendben.")
