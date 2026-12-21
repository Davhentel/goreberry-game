"""A Phase 5 UI és a régi mentés kompatibilitásának böngészős próbája."""
import os
import shutil
from playwright.sync_api import sync_playwright

url = os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/')
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium')) as browser:
        page = browser.new_page(has_touch=True, is_mobile=True, viewport={'width': 667, 'height': 375})
        page.set_default_timeout(10000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url)
        page.evaluate("""() => {
          localStorage.setItem('verbogyo', JSON.stringify({
            version:1,gold:5000,gems:150,shards:200,
            bag:[0,1,2,3,8,29,111,129,169,179,128],equipped:[0,-1,-1,-1,-1],
            upgrades:{128:11},journal:[500],
            settings:{twin:true,gore:0}
          }))
        }""")
        page.reload()
        page.locator('nav').wait_for()
        def tab(i):
            page.locator('nav button').nth(i).tap()
            page.locator('.panel .scroll').wait_for()
        def state():
            return page.evaluate("navigator.locks.request('verbogyo-save-write', () => JSON.parse(localStorage.getItem('verbogyo')))")
        for width, height in [(568,320), (667,375), (844,390), (1366,768)]:
            page.set_viewport_size({'width':width,'height':height})
            for i in [1,2,3,4,5,6,7]:
                tab(i)
                assert page.locator('.panel .scroll').evaluate('e=>e.scrollWidth-e.clientWidth<=1'), (i,width,height)
        page.set_viewport_size({'width':667,'height':375})
        tab(7)
        page.get_by_role('button', name='Mind a 11 Ultimátum Fegyver Hozzáadása').tap()
        assert sum(state()['quantities'][i] for i in list(range(90,100))+[103]) == 11
        page.get_by_role('button', name='Teljes Ultimátum Szett Hozzáadása').tap()
        assert sum(state()['quantities'][i] for i in [*range(124,129),*range(149,154),*range(174,179),*range(199,204)]) == 21
        page.locator('input[type=search]').fill('Káosz-katana')
        page.get_by_role('button', name='Hozzáadás a Táskához').tap()
        assert state()['quantities'][92] == 2
        assert state()['upgrades'][92] == 0
        assert state()['upgrades'][128] == 11
        tab(2)
        assert page.get_by_text('Felszerelt tárgyak', exact=True).count() == 1
        assert page.locator('.gear-slot').count() == 5
        page.locator('.gear-tile').filter(has_text='GIGANTIKUS AGY-BÚRA').get_by_role('button', name='Felszerelés', exact=True).tap()
        assert state()['equipped'][1] == 128
        tab(1)
        assert page.locator('.phase5-character-glow').count() == 1
        tab(6)
        assert page.get_by_text('500', exact=False).count() > 0
        page.get_by_role('button', name='Bezárás').tap()
        page.locator('.launch').tap()
        page.locator('.hud').wait_for()
        cdp = page.context.new_cdp_session(page)
        def touch(kind, points):
            cdp.send('Input.dispatchTouchEvent', {'type':'touch'+kind, 'touchPoints':[
                {'id':n,'x':x,'y':y} for n,x,y in points]})
        touch('Start', [(1,100,170)])
        touch('Start', [(1,100,170),(2,480,150)])
        touch('Move', [(1,155,190),(2,443,120)])
        page.wait_for_timeout(300)
        touch('End', [])
        assert page.locator('canvas').first.is_visible()
        assert not errors, errors
        print('Táska, Admin, mentés, karakterizzás és fektetett kétkezes harci bevitel: rendben')
