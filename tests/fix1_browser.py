"""A megjelenített árak és jutalmak egyeznek a jóváírt/levont egyenleggel."""
from datetime import datetime, timezone
import os
import re
import shutil
from playwright.sync_api import sync_playwright


def run(browser, url):
    page = browser.new_page(has_touch=True, viewport={"width": 667, "height": 375}, timezone_id="UTC")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda reply: errors.append(reply.url) if reply.status >= 400 else None)
    world19 = next(
        day for day in range(20800, 20900)
        if ((day * 2654435761) & 0xFFFFFFFF) % 20 == 19
    )
    page.clock.set_fixed_time(datetime.fromtimestamp(world19 * 86400 + 12 * 3600, timezone.utc))
    page.add_init_script("""if (!localStorage.getItem('verbogyo')) localStorage.setItem('verbogyo', JSON.stringify({
      version: 2, gold: 5000, shards: 20, unlocked: 500, level: 1,
      bag: [0,119,139], equipped: [0,119,139,-1,-1],
      talents:[0,0,0,0,0,0,0,0,5,0,0,0], settings: { sound: 0, music: 0 }
    }))""")
    page.goto(url)

    def state():
        return page.evaluate("navigator.locks.request('verbogyo-save-write', () => JSON.parse(localStorage.verbogyo))")

    def tap(text, exact=True):
        page.get_by_text(text, exact=exact).first.tap()

    def panel(n):
        page.locator("nav button").nth(n).tap()

    def victory():
        page.locator(".choices, .run-summary").first.wait_for()
        while not page.locator(".run-summary").count():
            page.locator(".choices button").first.tap()
            page.locator(".choices, .run-summary").first.wait_for()

    def continue_room():
        previous = page.locator(".run-summary").element_handle()
        tap("Következő szint")
        # The shared E2 storage preflight runs asynchronously. Do not mistake
        # the previous room's receipt for the next completed room.
        page.wait_for_function("(previous) => !previous.isConnected", arg=previous)

    page.locator(".stage").tap()
    page.get_by_text("Alapjutalom: 1 Vérgyémánt és 2 Lélekszilánk (jelenleg befér: 1 / 2).", exact=False).wait_for()
    page.select_option('select[aria-label="Fejezet"]', '49')
    page.locator(".world-card strong").get_by_text("Süti-Sátán", exact=False).wait_for()
    assert page.locator(".world-card img").last.get_attribute("src").endswith("/bosses/20.png")
    page.get_by_role("button", name="Bezárás").tap()

    panel(7)
    page.get_by_role("switch", name="Halhatatlanság").tap()
    page.get_by_role("switch", name="Együtéses ölés").tap()
    tap("10×")
    page.get_by_role("button", name="Bezárás").tap()
    page.locator(".modes .daily").tap()
    page.locator(".choices").wait_for()
    gold = state()["gold"]
    price = page.locator(".draft").get_by_role("button", name=re.compile("^ÚJRASORSOLÁS"))
    assert price.count() == 1 and price.is_enabled()
    assert price.locator(".money").inner_text() == "100"
    price.tap()
    assert state()["gold"] == gold - 100
    victory()

    # With a two-piece set: 2, 2, then 3 shards including the remainder from both earlier rooms.
    assert state()["shards"] == 22
    continue_room()
    victory()
    assert state()["shards"] == 24
    continue_room()
    page.get_by_role("button", name="Szünet / Kezelőpult").tap()
    page.get_by_text("Alapjutalom: 2 Vérgyémánt és 3 Lélekszilánk (jelenleg befér: 2 / 3).").wait_for()
    tap("Folytatás")
    victory()
    assert state()["shards"] == 27
    tap("Főmenü")

    panel(7)
    page.locator("input[type=number]").fill("500")
    tap("Ugrás")
    page.locator(".boss-intro strong").get_by_text("Süti-Sátán", exact=False).wait_for()
    assert page.locator(".boss-intro img").get_attribute("src").endswith("/bosses/20.png")
    assert "1/3." in page.locator(".boss-hp").inner_text()
    victory()
    assert not page.get_by_role("button", name="Következő szint").count()
    assert not errors, errors[:6]
    print("A 20. napi biom ára, a 2/2/3 Lélekszilánk jóváírás és a háromfázisú 500. szint rendben.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
        run(browser, os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
        browser.close()
