import json
import os
import shutil
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


def run(p):
    errors = []
    p.set_default_timeout(8000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    p.on(
        "console", lambda msg: errors.append(msg.text) if msg.type == "error" else None
    )
    p.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
    p.wait_for_selector("nav")

    def tap(s):
        p.get_by_text(s, exact=True).first.tap()

    def click(css):
        p.locator(css).first.tap()

    def state():
        return p.evaluate("navigator.locks.request('verbogyo-save-write', () => JSON.parse(localStorage.getItem('verbogyo')))")

    def tab(n):
        p.locator("nav button").nth(n).tap()

    def size(w, h):
        p.set_viewport_size(dict(width=w, height=h))

    def scrollcheck():
        for i in [1, 2, 3, 4, 5, 6, 7, 8]:
            if i == 8:
                click(".settings")
            else:
                tab(i)
            over = p.locator(".scroll").evaluate(
                "(e)=>[e.scrollWidth-e.clientWidth, e.scrollHeight-e.clientHeight]"
            )
            assert over[0] <= 1, (i, p.viewport_size, over)
            assert p.evaluate("document.documentElement.scrollHeight<=innerHeight")

    size(375, 812)
    click(".rotate")
    scrollcheck()
    tab(0)
    for w, h in [(568, 320), (844, 390), (1366, 768)]:
        size(w, h)
        scrollcheck()
        tab(0)
    print("panels ok")
    size(640, 360)
    click(".settings")
    tap("Kétkaros")
    p.get_by_role("switch", name="Képkockaszám").tap()
    p.get_by_role("slider", name="Képernyőrázás erőssége").fill("32")
    assert state()["settings"]["shakeStrength"] == 32
    p.get_by_role("switch", name="Képernyőrázás").tap()
    p.get_by_role("slider", name="Képernyőrázás erőssége").wait_for(state="detached")
    p.get_by_role("switch", name="Képernyőrázás").tap()
    p.get_by_role("slider", name="Képernyőrázás erőssége").wait_for()
    assert p.get_by_role("slider", name="Képernyőrázás erőssége").input_value() == "32"
    assert state()["settings"]["twin"]
    p.reload()
    click(".settings")
    assert p.locator("button.selected").count() >= 2
    p.get_by_role("slider", name="Képernyőrázás erőssége").wait_for()
    assert p.get_by_role("slider", name="Képernyőrázás erőssége").input_value() == "32"
    with p.expect_download() as downloaded:
        tap("Mentés letöltése")
    assert json.load(open(downloaded.value.path())) == state()
    tap("Önműködő lövés")
    assert state()["settings"]["twin"] is False
    p.on("dialog", lambda d: d.accept())
    p.locator("input[type=file]").set_input_files(str(downloaded.value.path()))
    p.get_by_text("Mentés betöltve.").wait_for()
    assert state()["settings"]["twin"]
    print("settings and saved file ok")
    tab(7)
    click(".panel .money")
    tap("Összes karakter feloldása")
    tap("Összes pálya feloldása")
    tap("Mind a 11 Ultimátum Fegyver Hozzáadása")
    p.get_by_role("switch", name="Halhatatlanság").tap()
    assert (
        state()["gold"] == 10500
        and state()["unlocked"] == 500
        and len(state()["characters"]) == 9
        and len(state()["bag"]) == 16
    )
    p.locator("input[type=search]").fill("Káosz-katana")
    tap("Hozzáadás a Táskához")
    assert state()["quantities"][92] == 2 and state()["upgrades"][92] == 0
    tap("Képességek")
    p.locator("input[type=search]").fill("Kövér Szív")
    click(".spawn button")
    tab(2)
    p.locator(".gear-tile").filter(has_text="Vödör-Sisak").get_by_role("button", name="Felszerelés", exact=True).tap()
    assert state()["equipped"][1] == 104
    tab(1)
    p.get_by_role("button", name="Pestis Pál", exact=True).tap()
    tap("Kiválasztás")
    assert state()["hero"] == 8
    tab(7)
    p.locator("input[type=number]").fill("500")
    tap("Ugrás")
    p.wait_for_selector(".hud")
    assert state()["level"] == 500
    current, maximum = p.locator(".health strong").first.inner_text().split(" / ") if p.locator(".health strong").count() else p.inner_text(".health").split(" / ")
    assert int(current.split()[-1]) == int(maximum.split()[0]) >= 110
    print("admin ok")
    client = p.context.new_cdp_session(p)

    def touch(kind, pts):
        client.send(
            "Input.dispatchTouchEvent",
            {
                "type": "touch" + kind,
                "touchPoints": [{"id": i, "x": x, "y": y} for i, x, y in pts],
            },
        )

    p.wait_for_selector(".boss-intro", state="detached")
    touch("Start", [(1, 100, 170)])
    touch("Start", [(1, 100, 170), (2, 480, 150)])
    touch("Move", [(1, 155, 190), (2, 443, 120)])
    p.wait_for_timeout(450)
    touch("End", [])
    click(".dash")
    p.wait_for_selector(".dash:disabled")
    click(".hud button")
    tap("KEZELŐPULT")
    p.get_by_role("switch", name="Együtéses ölés").tap()
    tap("3×")
    p.locator("input[type=number]").fill("1")
    tap("Ugrás")
    click(".hud button")
    tap("Beállítások")
    tap("Önműködő lövés")
    click('button[aria-label="Bezárás"]')
    tap("Folytatás")
    p.keyboard.down("KeyD")
    p.wait_for_timeout(700)
    p.keyboard.up("KeyD")
    p.wait_for_selector(".choices", timeout=9000)
    before = state()["gold"]
    click(".draft .row button")
    assert state()["gold"] == before - 100
    # Earnings skills picked after wave 1 affect five enemies, then six more in wave 3.
    bonus = 0
    expected = before - 100 + 4 * 10
    for enemies in [5, 6]:
        if enemies == 6:
            p.wait_for_selector(".choices", timeout=9000)
            click(".draft .row button:last-child")
        p.locator(".draft .row button").first.wait_for(state="detached")
        name = p.locator(".choices h3").first.text_content()
        bonus += {"Aranyfog-Éhség": 1, "Mohó Ördög Alkuja": 3}.get(name, 0)
        expected += enemies * (10 + bonus)
        click(".choices button")
    p.get_by_text("Győzelem!").wait_for(timeout=9000)
    assert sum(state()["journal"]) == 15
    summary = p.get_by_role("dialog", name="Győzelem!")
    assert summary.get_by_role("heading", name="Sebzés forrásonként").is_visible()
    assert summary.locator(".run-summary-source").count() > 0
    gold = summary.locator(".run-summary-loot .gear-currency").filter(has_text="Aranyfog")
    earned = int("".join(c for c in gold.inner_text() if c.isdigit()))
    assert state()["gold"] == before - 100 + earned
    # Active streaks add 20% per kill, rounded per coin.
    assert expected <= state()["gold"] <= expected + round((expected - before + 100) * .2) + 7
    tap("Főmenü")
    tab(7)
    tap("10×")
    tap("Főellenfél szobája")
    p.get_by_text("Győzelem!").wait_for()
    assert state()["journal"][32] == 1
    tap("Főmenü")
    print("combat ok")
    p.evaluate("localStorage.setItem('masik-jatek', 'megmarad')")
    tab(7)
    click("button.danger")
    tap("Folytatás")
    tap("Mégse")
    assert state()["gold"] > 0
    click("button.danger")
    tap("Folytatás")
    tap("Végleges törlés")
    p.wait_for_selector("nav")
    p.wait_for_timeout(450)
    assert p.evaluate("localStorage.getItem('verbogyo')") is None
    assert p.evaluate("localStorage.getItem('masik-jatek')") == "megmarad"
    p.evaluate("localStorage.setItem('verbogyo','not JSON')")
    p.reload()
    modal = p.get_by_role("alertdialog", name="Mentés helyreállítása")
    modal.wait_for()
    assert p.evaluate("localStorage.getItem('verbogyo')") == 'not JSON'
    modal.get_by_role("button", name="Új tiszta profil indítása (jóváhagyva)").tap()
    modal.wait_for(state="detached")
    click(".settings")
    tap("Kétkaros")
    assert state()["version"] == 2 and state()["unlocked"] == 1
    print("reset and corrupt save ok")
    p.evaluate("""localStorage.removeItem("verbogyo_save_guard"); localStorage.setItem("verbogyo", JSON.stringify({
     version:0,currencies:{gold:132},equipped:[0],talents:[0,1],unlockedLevel:700,hero:12,settings:{gore:6}
 }))""")
    p.reload()
    click(".settings")
    tap("Kétkaros")
    migrated = state()
    assert migrated["gold"] == 132 and migrated["hero"] == 0
    assert migrated["unlocked"] == 500 and migrated["settings"]["gore"] == 2
    tab(1)
    roster = p.locator(".lineup button")
    assert roster.count() == 9
    for i in range(9):
        roster.nth(i).tap()
        assert p.locator(".hero-details dt").count() == 9
        for direction in ["front", "side", "back", "action"]:
            img = p.locator(".carousel img")
            img.evaluate("img => img.decode()")
            assert urlparse(img.get_attribute("src")).path.endswith(f"/{i + 1}-{direction}.webp")
            assert urlparse(img.get_attribute("src")).query.startswith("v=")
            p.get_by_role("button", name="Jobbra forgatás").tap()
    p.get_by_role("button", name="Balra forgatás").tap()
    assert p.locator(".carousel img").get_attribute("alt") == "Akciópóz"
    assert p.locator(".recruit .gold").is_disabled()
    click(".gem-unlock")
    assert state()["hero"] == 8 and state()["gems"] == 0
    p.reload()
    assert p.locator(".hero img").get_attribute("alt") == "Pestis Pál"
    tab(7)
    click(".panel .money")
    before = state()["gold"]
    tab(1)
    roster.nth(1).tap()
    assert p.locator(".gem-unlock").is_disabled()
    click(".recruit .gold")
    assert state()["gold"] == before - 1000 and state()["hero"] == 1
    roster.nth(8).tap()
    tap("Kiválasztás")
    assert state()["gold"] == before - 1000 and state()["hero"] == 8
    assert sorted(state()["characters"]) == [0, 1, 8]
    attack = p.locator(".hero-details dd").nth(1)
    assert attack.inner_text() == "23"
    tap("Bónuszokkal")
    assert int(attack.inner_text()) > 23
    print("character views, purchases and bonuses ok")
    p.evaluate("""localStorage.removeItem("verbogyo_save_guard"); localStorage.setItem("verbogyo", JSON.stringify({
        version:1, gold:5000, settings:{sound:0,music:0}, talents:[0,0,0,0,0,0,0,0,0,1]
    }))""")
    p.reload()
    tab(7)
    p.get_by_role("switch", name="Halhatatlanság").tap()
    tap("Képességek")
    assert p.locator(".spawn button").count() == 100

    def max_skill(name, count):
        p.locator("input[type=search]").fill(name)
        assert p.locator(".spawn button").count() == 1
        for _ in range(count):
            click(".spawn button")
        assert p.locator(".spawn button").is_disabled()

    max_skill("Dupla Cső", 5)
    max_skill("Láncvillám-Vihar", 3)
    tap("Evolúciók")
    assert p.locator(".spawn button").count() == 15
    max_skill("KREMATÓRIUM-NAPRENDSZER", 1)
    tap("Ugrás")
    p.wait_for_selector(".draft .evolution")
    for w, h in [(320, 568), (568, 320), (1366, 768), (812, 375)]:
        size(w, h)
        assert p.locator(".draft").evaluate("e => e.scrollWidth <= e.clientWidth+1")
    click(".draft .row button:last-child")
    assert p.locator(".draft .row button").count() == 0
    assert p.locator(".evolution h3").inner_text() == "TESLA-GOLYÓSZÓRÓ"
    click(".evolution")
    assert "76 / 90" in p.inner_text(".health")
    for _ in range(2):
        click(".choices button")
    tap("Következő szint")
    click(".hud button")
    click(".active-skills summary")
    assert "TESLA-GOLYÓSZÓRÓ" in p.inner_text(".active-skills")
    assert "KREMATÓRIUM-NAPRENDSZER" in p.inner_text(".active-skills")
    tap("A Kínzó-Tábor")
    click(".launch")
    p.wait_for_selector(".draft")
    assert p.locator(".evolution").count() == 0
    click(".choices button")
    click(".hud button")
    click(".active-skills summary")
    assert p.locator(".active-skills strong").count() == 1
    print("evolution, blood cost, skill carry and new run ok")
    assert not errors, errors[:5]


if __name__ == "__main__":
    with sync_playwright() as pw:
        with pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium")) as browser:
            run(browser.new_page(has_touch=True, is_mobile=True))
