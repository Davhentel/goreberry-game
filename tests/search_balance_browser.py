"""D: exact mobile balances and accent-independent inventory/administrator search."""
import json
import os
import unicodedata
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
OUT = Path(os.getenv("D_SCREENSHOTS","test-results/d-search"))
SIZES = [(3440, 1440), (2560,1080), (1366, 768), (667, 375), (568, 320), (390, 844)]

def check(browser, width, height):
    mobile = width <= 840
    context = browser.new_context(viewport={"width": width, "height": height}, has_touch=mobile)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    seed = {"version": 2, "gold": 1_000_000_000, "gems": 987_654_321, "shards": 123_456_789,
            "bag":[0,12,104,129,154,179], "settings":{"music":0,"sound":0}}
    page.add_init_script("if (!localStorage.getItem('verbogyo')) localStorage.setItem('verbogyo',"+json.dumps(json.dumps(seed))+")")
    try:
        page.goto(URL)
        bar = page.locator(".currencies")
        for index, amount in enumerate(("1\u00a0000\u00a0000\u00a0000", "987\u00a0654\u00a0321", "123\u00a0456\u00a0789")):
            button = bar.locator("[data-panel-source='currency-" + str(index) + "']")
            if mobile:
                button.tap()
            else:
                button.focus()
                page.keyboard.press("Enter")
            popup = bar.locator(".balance-popover")
            expect(popup).to_be_visible()
            expect(popup.locator("strong")).to_have_text(amount)
            expect(button).to_have_attribute("aria-expanded","true")
            box=popup.bounding_box()
            assert box and box["x"]>=0 and box["y"]>=0 and box["x"]+box["width"]<=width+1 and box["y"]+box["height"]<=height+1, (width,height,box)
            if index==0:
                # The shop shortcut survives the touch popover.
                popup.get_by_role("button",name="Bolt megnyitása").click()
                expect(page.get_by_role("dialog",name="BOLT")).to_be_visible()
                page.get_by_role("button",name="Bezárás").click()
                expect(button).to_be_focused()
            elif index==1 and mobile:
                # Touch dismissal outside the popover, without opening any menu.
                point=page.evaluate("""() => {
                  for(let y=10;y<innerHeight-10;y+=20) for(let x=10;x<innerWidth-10;x+=20) {
                    const e=document.elementFromPoint(x,y);
                    if(e && !e.closest('button, a, input, .currencies, nav, .panel')) return [x,y];
                  }
                  throw Error('Nincs szabad érintési pont.');
                }""")
                page.touchscreen.tap(*point)
                expect(popup).to_have_count(0)
            else:
                page.keyboard.press("Escape")
                expect(popup).to_have_count(0)
                expect(button).to_be_focused()

        page.locator("nav button").nth(2).click()
        panel=page.get_by_role("dialog",name="TÁSKA")
        box=panel.get_by_role("searchbox")
        box.fill("horgaszbot")
        expect(panel.locator(".gear-grid > .gear-tile:visible")).to_have_count(1)
        expect(panel.get_by_role("heading",name="Horgászbot Horoggal")).to_be_visible()
        box.fill("HO\u0301RGA\u0301SZBOT")
        # Intentional accented decomposition with wrong first accent still normalizes.
        expect(panel.locator(".gear-grid > .gear-tile:visible")).to_have_count(1)
        box.fill("nincsenilyen")
        expect(panel.get_by_text("Nincs a szűrőknek megfelelő tárgy.")).to_be_visible()
        panel.get_by_role("button",name="Bezárás").click()
        page.locator("nav button").nth(7).click()
        admin=page.get_by_role("dialog",name="KEZELŐPULT")
        admin.get_by_role("searchbox").fill("horgaszbot")
        select=admin.get_by_role("combobox",name="Behívható tárgy")
        expect(select.locator("option")).to_have_count(1)
        expect(select.locator("option")).to_have_text("Horgászbot Horoggal · Gyakori")
        expect(select).to_have_value("12")
        admin.get_by_role("searchbox").fill("hoher tusarku")
        expect(select.locator("option")).to_have_count(1)
        expect(select.locator("option")).to_contain_text("Hóhér Tűsarkú")
        admin.get_by_role("button",name="Képességek",exact=True).click()
        admin.get_by_role("searchbox").fill("tuz")
        assert admin.locator(".spawn button").count()>0
        assert all("tuz" in "".join(c for c in unicodedata.normalize("NFD", v.lower()) if not unicodedata.combining(c))
                   for v in admin.locator(".spawn button > span:last-child").all_inner_texts())
        admin.get_by_role("button",name="Evolúciók",exact=True).click()
        admin.get_by_role("searchbox").fill("husdaralo-korona")
        expect(admin.locator(".spawn button")).to_have_count(1)
        expect(admin.locator(".spawn button")).to_contain_text("HÚSDARÁLÓ-KORONA")
        assert not errors, errors
        print(f"{width}×{height}: pontos egyenleg, Bolt, ékezetmentes keresés rendben.")
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(OUT / f"{width}x{height}.png"))
        raise
    finally:
        context.close()

if __name__ == "__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            for w,h in SIZES:
                check(browser,w,h)
        finally:
            browser.close()
