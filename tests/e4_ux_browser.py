"""E4: visible chest receipt, unbroken shop prices, private search, popover and touch targets."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/')
OUT = Path(os.getenv('SCREENSHOT_DIR', 'test-results/e4-ux'))
SIZES = [(3440,1440),(2560,1080),(1366,768),(667,375),(568,320),(390,844)]
# Télapó-Terminátor (45) discovered; unrelated bosses remain undiscovered.
JOURNAL = [0] * 104
JOURNAL[45] = 1
SAVE = dict(version=2, gold=1000000, gems=10000, shards=10000,
            bag=[0,111,129,169,179], equipped=[0,111,129,169,179],
            journal=JOURNAL, settings={'music':0,'sound':0})


def contained(control, in_scroll=True):
    return control.evaluate("""(e,inScroll) => {
      const b=e.getBoundingClientRect();
      const p=inScroll ? e.closest('.scroll').getBoundingClientRect() : {top:0,bottom:innerHeight,left:0,right:innerWidth};
      return b.top>=p.top-1 && b.bottom<=p.bottom+1 && b.left>=p.left-1 && b.right<=p.right+1;
    }""", in_scroll)


def hitbox(control):
    control.scroll_into_view_if_needed()
    box = control.bounding_box()
    assert box and min(box['height'],box['width'])>=44-0.05, box
    assert control.evaluate("""e => {const b=e.getBoundingClientRect();
      return [[b.x+b.width/2,b.y+3],[b.x+b.width/2,b.bottom-3],[b.x+3,b.y+b.height/2],[b.right-3,b.y+b.height/2]]
       .every(([x,y])=>e.contains(document.elementFromPoint(x,y))) }"""), box


def check(browser, w, h):
    mobile=w<=840
    context=browser.new_context(viewport={'width':w,'height':h},has_touch=mobile,reduced_motion='reduce')
    page=context.new_page()
    page.add_init_script('if(!localStorage.getItem("verbogyo"))localStorage.setItem("verbogyo",'+json.dumps(json.dumps(SAVE))+')')
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    try:
        page.goto(URL)
        nav=page.locator('nav button')
        nav.first.wait_for()
        page.evaluate('document.fonts.ready')
        bar=page.locator('.currencies')
        popup=bar.locator('.balance-popover')
        for i in range(3):
            trigger=bar.locator(f'[data-panel-source="currency-{i}"]')
            trigger.focus()
            page.keyboard.press('Enter')
            expect(popup).to_be_visible()
            page.keyboard.press('Tab')
            shop=popup.get_by_role('button',name='Bolt megnyitása')
            expect(shop).to_be_focused()
            page.keyboard.press('Shift+Tab')
            expect(trigger).to_be_focused()
            page.keyboard.press('Tab')
            expect(shop).to_be_focused()
            if i==0:
                page.keyboard.press('Escape')
                expect(trigger).to_be_focused()
            elif i==1:
                # Natural forward tab reaches the next currency control and closes the former popup.
                page.keyboard.press('Tab')
                expect(bar.locator('[data-panel-source="currency-2"]')).to_be_focused()
            else:
                page.keyboard.press('Enter')
                panel=page.get_by_role('dialog',name='BOLT')
                expect(panel).to_be_visible()
                panel.get_by_role('button',name='Bezárás').click()
                expect(trigger).to_be_focused()
            expect(popup).to_have_count(0)
        def tab(i):
            nav.nth(i).click()
            panel=page.locator('.panel')
            expect(panel).to_be_visible()
            return panel
        panel=tab(5)
        if w<h:
            # The entire shop can scroll; each final currency name is one unbroken, in-bounds word.
            for control in panel.locator('.gear-price-button').all():
                control.scroll_into_view_if_needed()
                assert control.evaluate("""e=>{
                    const a=e.querySelector('.gear-chest-action'),c=e.querySelector('.gear-currency'),n=e.querySelector('.gear-currency-name');
                    if(!a||!c||!n)return true;
                    const first=a.getBoundingClientRect(), second=c.getBoundingClientRect(), name=n.getBoundingClientRect(), b=e.getBoundingClientRect();
                    return first.bottom<=second.top+.5 && name.width>=n.scrollWidth-1 && name.left>=b.left-1 && name.right<=b.right+1 && n.getClientRects().length===1;
                }"""), control.inner_text()
            for button in panel.locator('.gear-exchange-button').all():
                button.scroll_into_view_if_needed()
                assert button.evaluate("""e=>[...e.querySelectorAll('span')].every(s=>{
                  const b=s.getBoundingClientRect(),p=e.getBoundingClientRect(); return s.getClientRects().length===1 && b.left>=p.left-1 && b.right<=p.right+1;
                })"""), button.inner_text()
        for i in range(3):
            chest=panel.locator('.gear-chest-grid article').nth(i).get_by_role('button',name='Nyitás')
            chest.click()
            result=panel.locator('.gear-reveal')
            expect(result).to_be_visible()
            expect(result).to_be_focused()
            title=result.get_by_role('heading')
            rarity=result.locator('.gear-rarity')
            keep=result.get_by_role('button',name='Elrakás')
            assert contained(title) and contained(rarity) and contained(keep), (w,h,title.bounding_box(),rarity.bounding_box(),keep.bounding_box())
            hitbox(keep)
            if mobile and i==0 and os.getenv('E4_SNAPSHOTS'):
                OUT.mkdir(parents=True,exist_ok=True)
                page.screenshot(path=str(OUT/f'{w}x{h}-chest.png'),animations='disabled')
            keep.click()
            expect(result).to_have_count(0)
            expect(chest).to_be_focused()
        panel=tab(6)
        search=panel.get_by_role('searchbox')
        search.fill('telapo')
        expect(panel.get_by_role('heading',name='Télapó-Terminátor')).to_be_visible()
        expect(panel.locator('.gear-bestiary')).to_have_count(1)
        search.fill('karamell hentes')
        expect(panel.locator('.gear-bestiary')).to_have_count(0)
        expect(panel.get_by_text('Nincs találat',exact=True)).to_be_visible()
        search.fill('ismeretlen leny')
        expect(panel.locator('.gear-bestiary')).to_have_count(103)
        assert panel.get_by_text('Karamell Hentes',exact=True).count()==0
        if mobile:
            panel=tab(2)
            for control in panel.locator('.gear-equipped').get_by_role('button',name='Levétel').all():
                hitbox(control)
            panel.get_by_role('button',name='Bezárás').click()
            page.get_by_role('button',name='Beállítások',exact=True).click()
            panel=page.locator('.panel')
            for control in panel.get_by_role('switch').all(): hitbox(control)
            panel.get_by_role('button',name='Bezárás').click()
            if w<h:
                for trigger in bar.locator('[data-panel-source^="currency-"]').all(): hitbox(trigger)
                panel=tab(1)
                for name in ('Balra forgatás','Jobbra forgatás','Bezárás'):
                    hitbox(panel.get_by_role('button',name=name))
                panel.get_by_role('button',name='Bezárás').click()
                hitbox(page.locator('.stage'))
                page.locator('.stage').click()
                panel=page.locator('.panel')
                hitbox(panel.get_by_role('button',name='Következő fejezet'))
                assert panel.get_by_role('combobox',name='Fejezet').bounding_box()['height']>=44
        assert not errors,errors
        print(f'{w}×{h}: E4 nyugta, árak, Bonc-napló, fókusz és érintési célpontok rendben.',flush=True)
    except Exception:
        OUT.mkdir(exist_ok=True,parents=True)
        page.screenshot(path=str(OUT/f'failure-{w}x{h}.png'),animations='disabled',timeout=2000)
        raise
    finally:
        context.close()

with sync_playwright() as pw:
    choice=os.getenv('BROWSER','chromium')
    options={'executable_path':os.environ['CHROMIUM_PATH']} if choice=='chromium' and os.getenv('CHROMIUM_PATH') else {}
    with getattr(pw,choice).launch(**options) as browser:
        for size in SIZES:
            check(browser,*size)
