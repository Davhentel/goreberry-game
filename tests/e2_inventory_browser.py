"""E2 explicit inventory actions and milestone cap safety, actual UI and Web Locks."""
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright, expect
from save_focus_browser import context, page, raw_state, wait_state, SEED

LOCK = 'verbogyo-save-write'
OUT = Path(os.getenv('SCREENSHOT_DIR', 'test-results/e2-inventory'))
CAP = 1_000_000_000

async def open_tab(p, index):
    await p.locator('nav button').nth(index).click()
    await p.locator('.panel').wait_for()

async def pair(p):
    return await p.evaluate("""() => [
      localStorage.getItem('verbogyo'), localStorage.getItem('verbogyo_save_guard')
    ]""")

async def hold_lock(p):
    await p.evaluate("""async name => {
        let acquired;
        const ready = new Promise(resolve => acquired = resolve);
        const wait = new Promise(resolve => window.e2InventoryRelease = resolve);
        window.e2InventoryHeld = navigator.locks.request(name, async () => {
            acquired();
            await wait;
        });
        await ready;
    }""", LOCK)

async def unlock(p):
    await p.evaluate("""async () => {
      window.e2InventoryRelease?.(); await window.e2InventoryHeld;
    }""")

async def evidence(ctx, name):
    for index, p in enumerate(ctx.pages):
        try:
            OUT.mkdir(parents=True, exist_ok=True)
            await p.screenshot(path=OUT / f'{name}-{index}.png')
        except Exception:
            pass

async def double_unequip(browser):
    ctx, errors = await context(browser, json.dumps({
        **SEED, 'profile': 'e2-unequip', 'bag': [0,1],
        'equipped': [0,-1,-1,-1,-1],
    }))
    holder = None
    try:
        a,b,holder = [await page(ctx) for _ in range(3)]
        for p in [a,b]:
            await open_tab(p,2)
        takes = [p.locator('.gear-equipped .gear-slot').first.get_by_role('button',name='Levétel') for p in [a,b]]
        await hold_lock(holder)
        for take in takes:
            await take.click()
            await expect(take).to_be_disabled()
        await a.wait_for_function("""async lock => (await navigator.locks.query()).pending.filter(l => l.name === lock).length === 2""",arg=LOCK)
        await unlock(holder)
        await wait_state(a,'s.equipped[0] === -1 && s.rev === 1')
        for p in [a,b]:
            await expect(p.locator('.gear-equipped .gear-slot').first).to_contain_text('Üres')
        state = await raw_state(a)
        assert state['equipped'][0] == -1 and state['quantities'][0] == 1 and state['gold'] == SEED['gold']
        assert (await pair(a))[0] == (await pair(a))[1]
        assert not errors, errors
    except Exception:
        await evidence(ctx, 'dupla-levetel')
        raise
    finally:
        if holder: await unlock(holder)
        await ctx.close()

async def cap_salvage(browser, wallet, tag):
    ctx,errors = await context(browser,json.dumps({
        **SEED, 'profile': 'e2-salvage', 'gold': wallet, 'shards': wallet,
        'bag': [0,1], 'equipped': [0,-1,-1,-1,-1],
    }))
    try:
        p = await page(ctx)
        await open_tab(p,2)
        before = await pair(p)
        await p.get_by_role('button',name='Szétszedés',exact=True).click()
        # The last equipped example must not be selectable.
        await expect(p.locator('.gear-tile').filter(has_text='Rozsdás Hentesbárd').get_by_role('button',name='Kijelölés')).to_be_disabled()
        item = p.locator('.gear-tile').filter(has_text='Szöges Baseballütő')
        await item.get_by_role('button',name='Kijelölés').click()
        p.once('dialog',lambda d: d.accept())
        await p.get_by_role('button',name='Kijelöltek szétszedése').click()
        await expect(p.locator('.gear-notice')).to_contain_text('a tárgy megmaradt')
        await expect(item).to_be_visible()
        assert await pair(p) == before
        await p.reload()
        await open_tab(p,2)
        await expect(p.locator('.gear-tile').filter(has_text='Szöges Baseballütő')).to_be_visible()
        assert not errors, errors
    except Exception:
        await evidence(ctx,'szetszedes-'+tag)
        raise
    finally:
        await ctx.close()

async def cap_claim(browser, wallet, tag):
    ctx,errors = await context(browser,json.dumps({
        **SEED, 'profile': 'e2-claim', 'gems': wallet, 'journal': [500],
    }))
    try:
        p=await page(ctx)
        await open_tab(p,6)
        before = await pair(p)
        enemy = p.locator('.gear-bestiary').filter(has_text='Gumimaci-zombi')
        for milestone in [10,100,500]:
            button=enemy.get_by_role('button',name=f'{milestone} ölés',exact=False)
            await expect(button).to_contain_text('később igényelhető')
            await button.click()
            await expect(p.locator('.gear-notice')).to_contain_text('később is igényelhető')
            await expect(button).not_to_contain_text('Átvéve')
        await expect(enemy).to_contain_text('Nincs aktív fajbónusz')
        assert await pair(p)==before
        # Space in the wallet becomes available; the original claim is still valid.
        await p.locator('nav button').nth(7).click()
        await p.evaluate("""async () => {
          const { economy } = await import('/goreberry-game/src/store/gameStore.ts');
          await economy(s => { s.gems -= 20; return {applied:true,charged:{gems:20}}; });
        }""")
        await open_tab(p,6)
        enemy = p.locator('.gear-bestiary').filter(has_text='Gumimaci-zombi')
        await enemy.get_by_role('button',name='10 ölés',exact=False).click()
        await expect(enemy.get_by_role('button',name='10 ölés',exact=False)).to_contain_text('Átvéve')
        state = await raw_state(p)
        assert state['gems'] == wallet-20+2 and state['journalClaims'][0] == 1
        assert not errors, errors
    except Exception:
        await evidence(ctx,'bonc-'+tag)
        raise
    finally:
        await ctx.close()

async def main():
    async with async_playwright() as pw:
        engine=os.getenv('BROWSER','chromium')
        path=os.getenv('CHROMIUM_PATH') if engine=='chromium' else None
        browser=await getattr(pw,engine).launch(executable_path=path)
        try:
            await double_unequip(browser)
            print(engine+': két egyidejű levétel, egyszeri módosítás — PASS',flush=True)
            for wallet,tag in [(CAP,'plafon'),(CAP-1,'plafon-minusz-egy')]:
                await cap_salvage(browser,wallet,tag)
                print(engine+': tárgyvédett szétszedés '+tag+' — PASS',flush=True)
                await cap_claim(browser,wallet,tag)
                print(engine+': Bonc-napló jutalma '+tag+' — PASS',flush=True)
        finally:
            await browser.close()

if __name__=='__main__':
    asyncio.run(main())
