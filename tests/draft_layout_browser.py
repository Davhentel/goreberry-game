"""Skill draft fits the actual safe-area content box and remains usable on iOS-sized viewports."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
OUT = Path(os.getenv("SCREENSHOT_DIR", "test-results/e6-draft-layout"))
GEOMETRIES = [(844, 390, 59), (852, 393, 59), (667, 375, 44),
              (568, 320, 44), (390, 844, 12), (1366, 768, 16), (3440, 1440, 30)]

def check(browser, kind, w, h, inset):
    page = browser.new_page(viewport={"width": w, "height": h}, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        page.goto(URL)
        await_setup = page.evaluate("""async inset => {
          // Simulate native safe-area padding that Playwright desktop engines
          // do not expose via env(safe-area-inset-left/right).
          document.documentElement.style.setProperty('--inset', inset+'px');
          const base = location.pathname.replace(/\\/?$/, '/');
          const store = await import(base+'src/store/gameStore.ts');
          const {SkillSystem, cards} = await import(base+'src/engine/SkillSystem.ts');
          const begin = SkillSystem.prototype.begin;
          SkillSystem.prototype.begin = function(...args) {
            const result = begin.apply(this,args);
            if(result) this.choices = ['Fal-Pattogás','Óriás-Gyilkos','Átlós Szórás']
                .map(name => cards.find(card => card.name===name));
            return result;
          };
          return store.update(s => {
            s.talents[9] = 1; s.gold = 5000; s.level=3; s.unlocked=3;
            s.settings.music = s.settings.sound = 0;
          });
        }""", inset)
        assert await_setup
        page.locator(".launch").tap()
        draft = page.locator(".dialog.draft")
        expect(draft).to_be_visible()
        expect(draft.locator(".choices button")).to_have_count(3)

        def assert_fit():
            measurements = draft.evaluate("""el => {
              const rect = r => ({left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height});
              const b=el.getBoundingClientRect(), v=el.parentElement.getBoundingClientRect(),
                    style=getComputedStyle(el.parentElement);
              return {outer:rect(b), veil:rect(v),
                 left: v.left+parseFloat(style.paddingLeft),
                 right: v.right-parseFloat(style.paddingRight),
                 top: v.top+parseFloat(style.paddingTop),
                 bottom:v.bottom-parseFloat(style.paddingBottom),
                 client:el.clientWidth, scroll:el.scrollWidth,
                 cards:[...el.querySelectorAll('.choices button')].map(e=>({...rect(e.getBoundingClientRect()),scroll:e.scrollWidth,client:e.clientWidth})),
                 buttons:[...el.querySelectorAll('.row button')].map(e=>rect(e.getBoundingClientRect()))};
            }""")
            b=measurements["outer"]
            assert b["left"] >= measurements["left"]-1 and b["right"] <= measurements["right"]+1, measurements
            assert b["top"] >= measurements["top"]-1 and b["bottom"] <= measurements["bottom"]+1, measurements
            assert abs((b["left"]+b["right"])/2-w/2)<=1, measurements
            assert measurements["scroll"] <= measurements["client"]+1, measurements
            for card in measurements["cards"]:
                assert card["left"] >= b["left"] and card["right"] <= b["right"], measurements
                assert card["scroll"] <= card["client"]+1, measurements
                assert card["width"] >= 44 and card["height"] >= 44, measurements
            if w > h:
                widths=[c["width"] for c in measurements["cards"]]
                assert max(widths)-min(widths)<=1, measurements
            for button in measurements["buttons"]:
                assert button["left"] >= b["left"] and button["right"] <= b["right"], measurements
                if h<=520 and w>h:
                    assert button["width"]>=44 and button["height"]>=44, measurements
            return measurements

        original=assert_fit()
        # The rightmost card must be reachable and clickable, not just clipped
        # inside an artificially hidden horizontal overflow.
        if w==844:
            reroll=draft.get_by_role("button", name="ÚJRASORSOLÁS", exact=False).first
            expect(reroll).to_be_enabled()
            reroll.tap()
            expect(draft.get_by_text("Az újrasorsolást felhasználtad.", exact=True)).to_be_visible()
            assert_fit()
        last=draft.locator(".choices button").last
        last.scroll_into_view_if_needed()
        assert last.evaluate("""e=> {
            const r=e.getBoundingClientRect(), d=e.closest('.dialog');
            const b=d.getBoundingClientRect(), x=(r.left+r.right)/2,
              y=(Math.max(r.top,b.top)+Math.min(r.bottom,b.bottom))/2;
            return e.contains(document.elementFromPoint(x,y));
        }"""), original
        last.tap()
        expect(draft).to_have_count(0)
        assert not errors, errors
        print(f"{kind}: {w}×{h}, oldalinset {inset}px: középre igazított, három elérhető kártya — PASS")
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(OUT/f"{kind}-{w}x{h}.png"))
        raise
    finally:
        page.close()

if __name__ == "__main__":
    with sync_playwright() as pw:
        kind=os.getenv("BROWSER","chromium")
        options={"executable_path":os.environ["CHROMIUM_PATH"]} if kind=="chromium" and os.getenv("CHROMIUM_PATH") else {}
        browser=getattr(pw,kind).launch(**options)
        try:
            for w,h,inset in GEOMETRIES:
                check(browser,kind,w,h,inset)
        finally:
            browser.close()
