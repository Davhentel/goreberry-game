"""Responsive affordances and panel layouts. Serve the app with Vite dev first."""
import json, os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

SIZES = [(3440, 1440), (2560, 1080), (1366, 768), (667, 375), (568, 320), (390, 844)]
URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
OUT = os.getenv("VISUAL_SCREENSHOTS")
# The existing Kezdő Lökés talent opens a real draft immediately; the UX
# assertions should not depend on random enemy movement or combat timing.
SAVE = dict(version=1, gold=999999, bag=[0,111,129,169,179], equipped=[0,111,129,169,179],
            settings={"sound":0, "music":0}, talents=[0,0,0,0,0,0,0,0,0,1,0,0])


def hitbox(control):
    assert control.evaluate("""e => {
      const b=e.getBoundingClientRect();
      return b.width>=44 && b.height>=44 &&
        [[b.x+b.width/2,b.y+4],[b.x+b.width/2,b.bottom-4],[b.x+4,b.y+b.height/2],[b.right-4,b.y+b.height/2]]
          .every(([x,y])=>e.contains(document.elementFromPoint(x,y)));
    }"""), (control, control.bounding_box())


with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium")) as browser:
        if OUT:
            Path(OUT).mkdir(exist_ok=True, parents=True)
        for w, h in [size for size in SIZES if not os.getenv("UX_WIDTHS") or str(size[0]) in os.getenv("UX_WIDTHS").split(",")]:
            p = browser.new_page(viewport={"width":w,"height":h}, is_mobile=w<900, has_touch=w<900)
            p.add_init_script(f"localStorage.setItem('verbogyo', JSON.stringify({json.dumps(SAVE)}));")
            p.goto(URL)
            nav = p.locator("nav button")
            nav.first.wait_for()
            p.evaluate("document.fonts.ready")
            short = w>h and h<=520
            data = nav.evaluate_all("""els=>els.map(e=>[
              e.getBoundingClientRect().width,e.getBoundingClientRect().height,
              e.querySelector('span').scrollWidth-e.querySelector('span').clientWidth
            ])""")
            assert len(data)==8 and max(x[0] for x in data)-min(x[0] for x in data)<1, (w,data)
            assert all(x[2]<=1 for x in data), (w,data)
            assert p.evaluate('document.body.scrollWidth')==w
            art = p.locator(".backdrop-art img")
            art.evaluate("img => img.decode()")
            assert art.evaluate("e => getComputedStyle(e).objectFit") == "cover"
            assert art.evaluate("e => new URL(e.currentSrc).pathname.endsWith('.webp')")

            def shot(label):
                if OUT:
                    p.screenshot(path=str(Path(OUT)/f"d-{w}-{label}.png"),animations="disabled")

            def tab(i):
                nav.nth(i).click()
                p.locator(".panel .scroll").wait_for()
                assert p.locator(".panel .scroll").evaluate("e => e.scrollWidth-e.clientWidth<=1"), (w,i)

            shot("home")
            if short:
                for item in nav.all()+[p.locator(".launch"),p.locator(".stage")]:
                    hitbox(item)
                p.locator(".stage").tap()
                p.get_by_role("dialog",name="PÁLYAVÁLASZTÓ").wait_for()
                p.get_by_role("button",name="Bezárás").click()
            tab(1)
            if short:
                for name in ("Balra forgatás","Jobbra forgatás"):
                    rotate=p.get_by_role("button",name=name)
                    hitbox(rotate)
                    rotate.tap()
            shot("hero")
            tab(2)
            if short:
                eq=p.locator(".gear-equipped")
                boxes=eq.locator(".gear-slot").evaluate_all("els => els.map(e => [e.offsetTop,e.offsetHeight])")
                assert len(set(x[0] for x in boxes))==1 and max(x[1] for x in boxes)<=112,(w,boxes)
            shot("gear")
            tab(5)
            if short:
                chests=p.locator(".gear-chest-grid .gear-chest")
                assert len(set(chests.evaluate_all("els => els.map(e=>Math.round(e.getBoundingClientRect().y))")))==1
                assert chests.evaluate_all("""els=>els.every(e=>
                    e.getBoundingClientRect().bottom<=e.closest('.scroll').getBoundingClientRect().bottom)""")
            shot("shop")
            tab(6)
            tools=p.locator(".gear-bestiary-tools")
            before=tools.bounding_box()["y"]
            scroll=p.locator(".panel .scroll")
            scroll.evaluate("e=>e.scrollTop=350")
            pinned=tools.bounding_box()["y"]
            assert abs(before-pinned)<=10 and scroll.evaluate("e=>e.scrollTop")>=320, (w,before,pinned)
            assert tools.get_by_label("Típus").is_visible()
            shot("bestiary-sticky")
            p.get_by_role("button",name="Bezárás").click()
            if short:
                p.locator(".launch").tap()
                draft=p.locator(".draft")
                draft.wait_for()
                for item in draft.locator(".row button").all():
                    hitbox(item)
                shot("draft")
                draft.locator(".choices button").first.tap()
                pause=p.locator(".hud button")
                pause.wait_for()
                hitbox(pause)
                hitbox(p.locator(".dash"))
                pause.tap()
                panel=p.get_by_role("dialog",name="Szünet")
                panel.wait_for()
                for item in panel.locator("button").all():
                    item.scroll_into_view_if_needed()
                    hitbox(item)
                shot("pause")
                panel.get_by_role("button",name="Folytatás").tap()
                p.locator(".hud button").wait_for()
            print(f"{w}×{h}: nav és panelek rendben", flush=True)
            p.close()
