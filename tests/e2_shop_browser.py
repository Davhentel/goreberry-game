"""E2-04: valódi kétlapos, elavult bolti szándék és készletplafon."""
import os
import json
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

URL = os.getenv('URL','http://127.0.0.1:4173/goreberry-game/')
OUT = Path(os.getenv('SCREENSHOT_DIR','test-results/e2-shop'))

def evaluate(page, body):
    return page.evaluate(r"""async () => {
      const base=location.pathname.replace(/\/?$/, '/');
      const g=await import(base+'src/store/gameStore.ts');
      const {itemData}=await import(base+'src/catalog.ts');
      """+body+"""
    }""")

def check(browser):
    ctx=browser.new_context(viewport={'width':667,'height':375},has_touch=True)
    seed=json.dumps(dict(version=2,gold=5000,gems=100,shards=0))
    ctx.add_init_script(f"if(location.origin !== 'null' && !localStorage.getItem('verbogyo'))localStorage.setItem('verbogyo',{json.dumps(seed)})")
    errors=[]
    ctx.on('page',lambda p:p.on('pageerror',lambda e:errors.append(str(e))))
    try:
        a=ctx.new_page()
        # Keep the shop intentionally stale until its own transaction reads storage.
        a.add_init_script("window.addEventListener('storage',e=>e.stopImmediatePropagation(),true)")
        a.goto(URL)
        a.locator('nav button').nth(5).click()
        chest=a.locator('.gear-chest-grid article').first.get_by_role('button')
        chest.click()
        expect(a.locator('.gear-reveal')).to_be_visible()
        before=a.evaluate("JSON.parse(localStorage.verbogyo)")
        b=ctx.new_page()
        b.goto(URL)
        evaluate(b,"await g.update(s=>{for(const item of itemData){g.addItem(s,item.id);s.quantities[item.id]=999}})")
        expect(chest).to_be_enabled()
        chest.click()
        expect(a.locator('.gear-reveal')).to_have_count(0)
        expect(a.locator('.phase5-panel > [role=status]')).to_have_text('Tárgykészlet megtelt.')
        expect(chest).to_be_disabled()
        assert all(x.is_disabled() for x in a.locator('.gear-chest-grid button').all())
        daily=a.locator('button[aria-describedby^=daily-full-]')
        expect(daily).to_have_count(6)
        assert all(x.is_disabled() for x in daily.all())
        after=a.evaluate("JSON.parse(localStorage.verbogyo)")
        assert [after[k] for k in ('gold','gems','pity','shop')]==[before[k] for k in ('gold','gems','pity','shop')]
        # Full individual/group grants are visibly blocked.
        a.locator('nav button').nth(7).click()
        expect(a.get_by_role('button',name='Hozzáadás a Táskához')).to_be_disabled()
        expect(a.get_by_role('button', name='Mind a 11 Ultimátum Fegyver Hozzáadása',exact=False)).to_be_disabled()
        expect(a.get_by_role('button', name='Teljes Ultimátum Szett Hozzáadása',exact=False)).to_be_disabled()
        # A partial grant should preserve the cap and report actual credit.
        evaluate(a,"await g.update(s=>{s.gold=g.MAX_CURRENCY-1})")
        a.get_by_role('button',name='10 000',exact=False).first.click()
        expect(a.get_by_text('Hozzáadva · 1 Aranyfog · Plafon miatt elutasítva:',exact=False)).to_be_visible()
        assert a.evaluate("JSON.parse(localStorage.verbogyo).gold")==1_000_000_000
        # Show both nominal and capped campaign reward.
        evaluate(a,"await g.update(s=>{s.gems=g.MAX_CURRENCY;s.shards=g.MAX_CURRENCY;})")
        a.keyboard.press('Escape')
        a.locator('.stage').click()
        expect(a.get_by_text('Alapjutalom:',exact=False)).to_contain_text('jelenleg befér: 0 / 0')
        assert not errors, errors
        print('E2-04: teli láda/napi ajánlat, elavult ládanyitás régi animáció nélkül, valós kezelőpulti nyugta és jutalom-előnézet.')
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        for i,page in enumerate(ctx.pages):
            page.screenshot(path=str(OUT/f'failure-{i}.png'),animations='disabled')
        raise
    finally:
        ctx.close()

with sync_playwright() as pw:
    browser_type=getattr(pw,os.getenv('BROWSER','chromium'))
    options={'executable_path':os.environ['CHROMIUM_PATH']} if browser_type.name=='chromium' and os.getenv('CHROMIUM_PATH') else {}
    with browser_type.launch(**options) as browser:
        check(browser)
