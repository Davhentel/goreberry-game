"""Check actual UI emblems and the shared Canvas miniboss crest recipes."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

EXPECTED = [1, 3, 8, 15, 16, 61, 68, 70, 83, 95, 96, 99, 100]
URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
OUT = Path(os.getenv("SCREENSHOT_DIR", "test-results/e4-emblems"))

def run(browser, size):
    page = browser.new_page(viewport={"width":size[0],"height":size[1]},has_touch=size[0]<900)
    journal = [0] * 104
    journal[84:103] = [1] * 19
    page.add_init_script("if (!localStorage.getItem('verbogyo')) localStorage.setItem('verbogyo',JSON.stringify(" + json.dumps({"version":1,"journal":journal,"gold":5000}) + "));")
    try:
        page.goto(URL)
        page.locator("nav button").nth(7).click()
        page.get_by_role("button", name="Képességek", exact=True).click()
        icons = page.locator(".spawn svg.skill-emblem")
        assert icons.count()==13
        ids = icons.evaluate_all("els=>els.map(e=>Number(e.dataset.skill))")
        assert ids == EXPECTED
        assert len(set(icons.evaluate_all("els=>els.map(e=>[...e.querySelectorAll('path')].slice(-4).map(n=>n.getAttribute('d')).join(' '))")))==13
        icons.first.scroll_into_view_if_needed()
        assert icons.first.evaluate("e=>{const r=e.getBoundingClientRect();return r.width>0&&Math.abs(r.width-r.height)<1}")
        page.get_by_role("button",name="Evolúciók",exact=True).click()
        assert page.locator(".spawn svg.evolution-emblem").count()==15
        page.locator("nav button").nth(3).click()
        talents = page.locator("svg.talent-emblem")
        assert talents.count()==12
        assert talents.evaluate_all("els=>els.map(e=>Number(e.dataset.talent))")==list(range(1,13))
        page.locator("nav button").nth(6).click()
        page.get_by_text("Típus",exact=False).first.locator("select").select_option("mini")
        cards = page.locator("article.gear-bestiary")
        assert cards.count()==20
        assert cards.last.locator("svg[data-mini-crest]").count()==0 and cards.last.get_by_text("Ismeretlen lény").count()==1
        badges = cards.locator("svg[data-mini-crest]")
        assert badges.count()==19
        data = badges.evaluate_all("els=>els.map(e=>[Number(e.dataset.miniCrest), e.querySelector('path:last-child').getAttribute('d'),e.querySelector('path:last-child').getAttribute('stroke')])")
        result = page.evaluate("""async badges => {
          const base=location.pathname.replace(/\\/?$/,'/');
          const { enemyVariant }=await import(base+'src/graphics/enemyVariants.ts');
          return badges.every(([id,d,color])=>enemyVariant(id).crest===d&&enemyVariant(id).badge===color);
        }""", data)
        assert result
        cards.nth(1).scroll_into_view_if_needed()
        # Verify the Canvas sprite code actually draws the same themed crest path.
        canvas = page.evaluate("""async () => {
          const base=location.pathname.replace(/\\/?$/,'/');
          const { sprite, foeImage }=await import(base+'src/graphics/SpriteRenderer.ts');
          const { createFoe }=await import(base+'src/engine/Enemies.ts');
          const { encounter }=await import(base+'src/data/biomes20.ts');
          const { enemyVariant }=await import(base+'src/graphics/enemyVariants.ts');
          const native=window.Path2D, paths=new Map();
          window.Path2D=new Proxy(native,{construct(target,args){const p=new target(...args); if(typeof args[0]==='string') paths.set(p,args[0]); return p}});
          const c=document.createElement('canvas').getContext('2d');
          c.canvas.width=c.canvas.height=220;
          const original=c.stroke.bind(c), drawn=[];
          c.stroke=(path)=>{if(path && paths.has(path))drawn.push(paths.get(path)); return path?original(path):original()};
          try {
            for(let id=84;id<104;id++){
              let img=foeImage(id);
              for(let i=0;i<100 && !(img.naturalWidth||img instanceof HTMLCanvasElement);i++){
                await new Promise(resolve=>setTimeout(resolve,25));
                img=foeImage(id);
              }
              if(!(img.naturalWidth||img instanceof HTMLCanvasElement))throw Error('sprite missing '+id);
              const e=createFoe(id,0,{x:110,y:110},encounter((id-84)*10+5),1,false);
              const n=drawn.length;
              c.save();c.translate(110,110);sprite(c,e,0);c.restore();
              if(!drawn.slice(n).includes(enemyVariant(id).crest))throw Error('crest missing '+id);
            }
            return true;
          } finally {window.Path2D=native}
        }""")
        assert canvas
        print(f"{size}: 13 skill + 12 talent + 15 unchanged evolution; 20 miniboss canvas marks and 19 visible portrait marks")
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=OUT/f"failure-{size[0]}x{size[1]}.png",timeout=3000)
        raise
    finally:
        page.close()

if __name__ == "__main__":
    with sync_playwright() as pw:
        kind=os.getenv("BROWSER","chromium")
        options={"executable_path":os.environ["CHROMIUM_PATH"]} if kind=="chromium" and os.getenv("CHROMIUM_PATH") else {}
        browser=getattr(pw,kind).launch(**options)
        try:
            for size in [(1366,768),(568,320)]:
                run(browser,size)
        finally:
            browser.close()
