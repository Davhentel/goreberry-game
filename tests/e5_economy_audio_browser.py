"""Transactional sound feedback through the real UI, with an injected sound recorder."""
import asyncio
import json
import os
from playwright.async_api import async_playwright, expect
from save_focus_browser import context, page, wait_state, SEED
from e2_inventory_browser import hold_lock, unlock

async def record(p):
    await p.evaluate("""async () => {
      const base = location.pathname.replace(/\\/?$/, '/');
      const { audioSynth } = await import(base + 'src/engine/AudioSynth.ts');
      window.e5Cues = [];
      audioSynth.play = (cue) => { window.e5Cues.push(cue); return true; };
    }""")

async def heard(p):
    return await p.evaluate("window.e5Cues.filter(cue => cue !== 'click')")

async def test(browser):
    ctx, errors = await context(browser, json.dumps({
        **SEED, 'profile':'e5-audio-browser', 'bag':[0,1], 'equipped':[0,-1,-1,-1,-1],
        'gold': 5000, 'gems': 100, 'shards': 100,
    }))
    holder = None
    try:
        a,b,holder = [await page(ctx) for _ in range(3)]
        for p in (a,b):
            await record(p)
            await p.locator('nav button').nth(2).click()
        takes = [p.locator('.gear-equipped .gear-slot').first.get_by_role('button',name='Levétel') for p in (a,b)]
        await hold_lock(holder)
        for take in takes:
            await take.click()
            await expect(take).to_be_disabled()
        assert await heard(a) == [] and await heard(b) == []
        await unlock(holder)
        await wait_state(a, 's.equipped[0] === -1 && s.rev === 1')
        for p in (a,b):
            await expect(p.locator('p.gear-notice')).not_to_be_empty()
        assert (await heard(a)) + (await heard(b)) == ['unequip']

        # One real purchase must sound after saved data, not for the other tab's storage event.
        await a.get_by_role('button', name='Bezárás').click()
        await a.locator('nav button').nth(1).click()
        await a.get_by_role('button', name='Bömbölő Béla', exact=True).click()
        await a.get_by_role('button', name='Feloldás 1000 Aranyfogért').click()
        await wait_state(a, 's.characters.includes(1) && s.gold === 4000')
        await a.wait_for_function("() => window.e5Cues.includes('purchase')")
        assert (await heard(a)).count('purchase') == 1
        assert 'purchase' not in await heard(b)
        assert not errors, errors
    finally:
        if holder: await unlock(holder)
        await ctx.close()

async def main():
    async with async_playwright() as pw:
        browser_name = os.getenv('BROWSER', 'chromium')
        executable = os.getenv('CHROMIUM_PATH') if browser_name == 'chromium' else None
        browser = await getattr(pw,browser_name).launch(executable_path=executable)
        try:
            await test(browser)
            print('E5 UI tranzakciós hang: sikeres, idempotens és szinkronizált eset rendben.')
        finally:
            await browser.close()

if __name__ == '__main__':
    asyncio.run(main())
