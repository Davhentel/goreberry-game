"""E2-01/02: true cross-tab lock races and forge/talent pending UI."""
import asyncio
import json
import os
from pathlib import Path

from playwright.async_api import async_playwright, expect
from save_focus_browser import context, page, SEED
from e1_reset_browser import hold_lock, release_lock, LOCK

OUT = Path(os.getenv('SCREENSHOT_DIR', 'test-results/e2-forge'))
ITEM = 45

async def saved(p):
    raw = await p.evaluate("""() => [localStorage.getItem('verbogyo'), localStorage.getItem('verbogyo_save_guard')]""")
    assert raw[0] == raw[1]
    return json.loads(raw[0])

async def open_panel(p, case):
    await p.locator('nav button').nth(3 if case == 'talent' else 4).click()
    await expect(p.locator('.panel .scroll')).to_be_visible()
    if case == 'talent':
        button = p.locator('.gear-tile').filter(has_text='Bőrkeményedés').get_by_role('button')
        success = 'Bőrkeményedés fejlesztve.'
    elif case == 'upgrade':
        button = p.locator('.gear-tile').first.get_by_role('button')
        success = 'A tárgy erősebb lett.'
    else:
        button = p.locator('.gear-affixes button').first
        await expect(button).to_contain_text('Zárolva — feloldás')
        success = 'Zárolás feloldva.'
    return button, success

async def run_case(browser, case):
    seed = {**SEED, 'profile': 'e2-forge-fixture', 'gold': 5000, 'gems':100, 'shards':100,
            'bag':[ITEM], 'equipped':[ITEM], 'locks':{str(ITEM):0} if case=='unlock' else {}}
    ctx, errors = await context(browser, json.dumps(seed))
    holder = None
    held = False
    try:
        a = await page(ctx)
        await a.evaluate("""() => localStorage.setItem('verbogyo_save_guard',localStorage.getItem('verbogyo'))""")
        await a.reload()
        b, holder = await page(ctx), await page(ctx)
        control_a, success = await open_panel(a, case)
        control_b, _ = await open_panel(b, case)
        initial = await saved(a)
        if case == 'talent':
            await expect(control_a).to_contain_text('200')
            await expect(control_b).to_contain_text('200')
        elif case == 'upgrade':
            await expect(control_a).to_contain_text('Erősítés +1')
            await expect(control_b).to_contain_text('Erősítés +1')
        await hold_lock(holder)
        held = True
        await control_a.click()
        await expect(control_a).to_be_disabled()
        await control_b.click()
        await expect(control_b).to_be_disabled()
        await a.wait_for_function("""async (name) => {
            const state = await navigator.locks.query();
            return state.held.some(lock=>lock.name===name) && state.pending.filter(lock=>lock.name===name).length===2
        }""", arg=LOCK)
        assert await saved(a) == initial, 'a várakozó művelet még nem írhat'
        await release_lock(holder)
        held = False
        notice_a, notice_b = a.locator('p.gear-notice'), b.locator('p.gear-notice')
        await expect(notice_a).to_have_text(success)
        await expect(notice_b).not_to_have_text('')
        await expect(notice_b).not_to_have_text(success)
        await expect(control_b).to_be_enabled()
        result = await saved(a)
        assert result['rev'] == initial.get('rev',0)+1, result
        if case=='talent':
            assert (result['gold'],result['talents'][0]) == (4800,1), result
            await expect(control_b).to_contain_text('400')
        elif case=='upgrade':
            # Price is derived from item rarity. The UI originally displayed +1.
            price = await a.evaluate(r"""async (id) => {
              const base = location.pathname.replace(/\/?$/, '/');
              const {getState,upgradeCost} = await import(base+'src/store/gameStore.ts');
              const s = getState();
              return upgradeCost(s,id)/2;
            }""", ITEM)
            assert (result['gold'],result['upgrades'][ITEM]) == (5000-price,1), result
            await expect(control_b).to_contain_text('Erősítés +2')
        else:
            assert (result['gems'],result['locks'][ITEM]) == (100,-1), result
            await expect(control_b).to_contain_text('Zárolás')
            await expect(control_b).not_to_contain_text('Zárolva')
        assert not errors,errors
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        for i,p in enumerate(ctx.pages):
            try:
                await p.screenshot(path=OUT/f'{case}-{i}.png')
            except Exception:
                pass
        raise
    finally:
        if held and holder:
            try:
                await release_lock(holder)
            except Exception:
                pass
        await ctx.close()

async def failed_write(browser):
    ctx, errors = await context(browser, json.dumps({
        **SEED, 'profile':'e2-forge-write-failure','bag':[ITEM],'equipped':[ITEM],
        'gold':5000,'gems':100,'shards':100,
    }))
    try:
        p = await page(ctx)
        await p.evaluate("""() => localStorage.setItem('verbogyo_save_guard',localStorage.getItem('verbogyo'))""")
        await p.reload()
        control, success = await open_panel(p,'upgrade')
        before = await saved(p)
        await p.evaluate("""() => {
            const write = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key,value) {
                if (key==='verbogyo_save_guard') throw new DOMException('injected','QuotaExceededError');
                return write.call(this,key,value);
            };
        }""")
        await control.click()
        notice = p.locator('p.gear-notice')
        await expect(notice).not_to_have_text('')
        await expect(notice).not_to_have_text(success)
        await expect(control).to_be_enabled()
        await expect(control).to_contain_text('Erősítés +1')
        assert await saved(p) == before
        assert not errors,errors
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        for i,p in enumerate(ctx.pages):
            try:
                await p.screenshot(path=OUT/f'write-failure-{i}.png')
            except Exception:
                pass
        raise
    finally:
        await ctx.close()

async def main():
    async with async_playwright() as pw:
        kind = os.getenv('BROWSER','chromium')
        path = os.getenv('CHROMIUM_PATH') if kind=='chromium' else None
        browser = await getattr(pw,kind).launch(executable_path=path)
        try:
            for case in ('talent','upgrade','unlock'):
                await run_case(browser,case)
                print(f'{kind}: E2 {case} valódi Web Lock verseny — PASS',flush=True)
            await failed_write(browser)
            print(f'{kind}: E2 kovács íráshiba — PASS',flush=True)
        finally:
            await browser.close()

if __name__ == '__main__':
    asyncio.run(main())
