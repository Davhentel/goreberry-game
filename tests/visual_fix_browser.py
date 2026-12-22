"""Képi regresszió: rögzített ikonkeretek, menü-találati felület, bossnál valódi sziluett."""
import json
import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright


SIZES = [(1366, 768), (667, 375), (568, 320), (390, 844)]
URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
SCREENSHOTS = os.getenv("VISUAL_SCREENSHOTS")


def inspect(page, width, height):
    page.set_viewport_size({"width": width, "height": height})
    page.locator("nav").wait_for()
    nav = page.locator("nav button").evaluate_all("""buttons => buttons.map(button => {
      const area = button.getBoundingClientRect(), icon = button.querySelector('img'),
        box = icon.getBoundingClientRect(), label = button.querySelector('span')
      const target = document.elementFromPoint(box.x + box.width / 2, box.y + 1)
      return { w: area.width, h: area.height, iconInside: box.y >= area.y &&
        box.y + box.height <= area.y + area.height && target?.closest('button') === button,
        cropped: label.scrollWidth > label.clientWidth + 1 }
    })""")
    assert len(nav) == 8
    assert max(n["w"] for n in nav) - min(n["w"] for n in nav) < 1, (width, height, nav)
    assert all(n["iconInside"] for n in nav), (width, height, nav)
    if width > height:
        assert all(not n["cropped"] for n in nav), (width, height, nav)
    if width > height and height <= 520:
        assert all(min(n["w"], n["h"]) >= 44 for n in nav), (width, height, nav)
    assert page.locator(".currencies, .currencies button").evaluate_all(
        "els => els.every(e=>e.scrollWidth-e.clientWidth<=1)"
    ), (width, height, "valuták")
    if width > height and height <= 520:
        logo = page.locator(".logo").bounding_box()
        currencies = page.locator(".currencies").bounding_box()
        assert logo["y"] >= currencies["y"] + currencies["height"], (width, height)
    if width <= 840:
        assert page.locator(".money-balance-compact").first.is_visible()
    def tab(i):
        icon = page.locator("nav button img").nth(i).bounding_box()
        page.touchscreen.tap(icon["x"] + icon["width"] / 2, icon["y"] + 1)
        page.locator(".panel .scroll").wait_for()
        assert page.locator("nav button").nth(i).evaluate("e => e.classList.contains('active')")
        assert page.locator(".panel .scroll").evaluate("e => e.scrollWidth-e.clientWidth<=1"), (
            width, height, i,
        )
    def screenshot(label):
        if SCREENSHOTS:
            page.screenshot(path=str(Path(SCREENSHOTS) / f"{width}-{label}.png"), animations="disabled")
    screenshot("menü")
    for i, label in [(2, "táska"),(4, "kovács"),(5, "bolt")]:
        tab(i)
        if i == 2:
            boxes = page.locator(".gear-slot .gear-art").evaluate_all("""els => els.map(e => {
              const b=e.getBoundingClientRect(), p=e.querySelector('img').getBoundingClientRect()
              return {w:b.width,h:b.height,y:b.y,iw:p.width,ih:p.height,fit:getComputedStyle(e.querySelector('img')).objectFit}
            })""")
            assert len(boxes) == 5
            assert max(n["w"] for n in boxes) - min(n["w"] for n in boxes) < 1, boxes
            if width > height:
                assert max(n["y"] for n in boxes) - min(n["y"] for n in boxes) < 1, boxes
            assert all(abs(n["w"]-n["h"]) < 1 and abs(n["iw"]-n["ih"]) < 1 and n["fit"] == "contain" for n in boxes), boxes
        assert page.locator(".gear-art img").evaluate_all("""imgs => imgs.every(img => {
          const box=img.getBoundingClientRect();return Math.abs(box.width-box.height)<1 && getComputedStyle(img).objectFit==='contain'
        })""")
        screenshot(label)
    tab(6)
    page.get_by_label("Típus").select_option("boss")
    bosses = page.locator(".gear-bestiary .gear-portrait")
    assert bosses.count() == 20
    assert bosses.first.get_attribute("src").endswith("/bosses/1.png")
    assert page.locator(".gear-bestiary").first.get_by_role("heading", name="Karamell Hentes").is_visible()
    for i in [1, 19]:
        boss = bosses.nth(i)
        boss.scroll_into_view_if_needed()
        assert boss.get_attribute("src").endswith(f"/bosses/{i+1}_silhouette.png")
        boss.evaluate("(img)=>img.decode()")
        assert boss.evaluate("(img)=>img.classList.contains('gear-boss-silhouette') && img.naturalWidth>0")
        assert page.locator(".gear-bestiary").nth(i).get_by_role("heading", name="Ismeretlen lény").is_visible()
    bosses.first.scroll_into_view_if_needed()
    screenshot("bonc-napló")
    page.get_by_role("button", name="Bezárás").click()


with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium")) as browser:
        if SCREENSHOTS:
            Path(SCREENSHOTS).mkdir(parents=True, exist_ok=True)
        page = browser.new_page(viewport={"width": 667, "height": 375}, has_touch=True, is_mobile=True)
        page.set_default_timeout(12000)
        journal = [0]*104
        journal[32] = 1
        save = json.dumps({
            "version": 1, "gold": 1000000000, "gems": 1000000000, "shards": 1000000000,
            "bag": [0, 111, 129, 169, 179], "equipped": [0, 111, 129, 169, 179],
            "talents": [0,0,0,0,0,0,0,0,0,1], "journal": journal,
            "settings": {"sound": 0, "music": 0},
        })
        page.add_init_script(f"""if (!sessionStorage.getItem('visual-fixture')) {{
            localStorage.setItem('verbogyo', JSON.stringify({save}));
            sessionStorage.setItem('visual-fixture', '1');
        }}""")
        page.goto(URL)
        for width, height in SIZES:
            inspect(page, width, height)
        assert page.locator(".currencies .money").first.get_attribute("title") == "1\xa0000\xa0000\xa0000 Aranyfog"
        page.set_viewport_size({"width": 667, "height": 375})
        page.locator(".launch").tap()
        page.locator(".draft").wait_for()
        assert page.locator(".draft .skill-icon > img, .draft .skill-icon > svg").evaluate_all("""icons => icons.length === 3 && icons.every(icon => {
          const p=icon.parentElement.getBoundingClientRect(), r=icon.getBoundingClientRect(),
            style=getComputedStyle(icon)
          return Math.abs(p.width-r.width)<1 && Math.abs(p.height-r.height)<1 &&
            style.transform==='none' && style.objectFit==='contain'
        })""")
        if SCREENSHOTS:
            page.screenshot(path=str(Path(SCREENSHOTS) / "667-képességválasztó.png"), animations="disabled")
        page.locator(".draft .choices button").first.tap()
        page.locator(".hud").wait_for()
        for width, height in [(667, 375), (568, 320)]:
            page.set_viewport_size({"width": width, "height": height})
            pause = page.locator(".hud button")
            dash = page.locator(".dash")
            for control in [pause, dash]:
                bounds = control.bounding_box()
                assert min(bounds["width"], bounds["height"]) >= 44, (width, height, bounds)
            pause.tap()
            page.get_by_role("dialog", name="Szünet").wait_for()
            page.get_by_role("button", name="Folytatás").tap()
            page.locator(".hud").wait_for()
        page.locator(".dash").tap()
        page.wait_for_function("document.querySelector('.dash')?.disabled === true", timeout=1000)
        page.close()

        edge = browser.new_page(viewport={"width": 568, "height": 320}, has_touch=True, is_mobile=True)
        edge.add_init_script("""localStorage.setItem('verbogyo', JSON.stringify({
          version: 1, gold: 99999, gems: 999999, shards: 999999999
        }));""")
        edge.goto(URL)
        currency = edge.locator(".currencies")
        currency.wait_for()
        assert currency.locator(".money").evaluate_all("""els => els.map(el => {
          const s = el.querySelector('.money-balance-compact')
          return s ? s.innerText : el.innerText
        })""") == ["99\xa0999", "999\xa0ezer", "999,9\xa0M"]
        assert currency.locator(".money").evaluate_all("els => els.map(el => el.title)") == [
            "99\xa0999 Aranyfog", "999\xa0999 Vérgyémánt", "999\xa0999\xa0999 Lélekszilánk"
        ]
        for width, height in [(568, 320), (667, 375)]:
            edge.set_viewport_size({"width": width, "height": height})
            assert edge.locator(".currencies, .currencies button").evaluate_all(
                "els => els.every(e=>e.scrollWidth-e.clientWidth<=1)"
            ), (width, height, "határértékek")
            assert edge.locator(".currencies .money").evaluate_all(
                "els => els.every(e=>getComputedStyle(e).fontVariantNumeric==='tabular-nums')"
            )
        edge.close()
    print("Vizuális próbák rendben: 4 méret, menü, tárgykeretek, Bonc-napló és képességikonok.")
