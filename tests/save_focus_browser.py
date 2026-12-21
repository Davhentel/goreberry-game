"""Production UI save/focus regressions, plus the real Room reward path in Vite dev.
Each case uses a fresh Chromium/WebKit browser context with synthetic data only.
"""
import asyncio
import json
import os
from pathlib import Path
import re

from playwright.async_api import async_playwright, expect

URL = os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/')
OUT = Path(os.getenv('SCREENSHOT_DIR', 'test-results/save-focus'))
SEED = {'version': 2, 'gold': 5000, 'gems': 10, 'shards': 20,
        'settings': {'numbers': True, 'sound': 0, 'music': 0}}

async def context(browser, raw=None):
    ctx = await browser.new_context(viewport={'width': 667, 'height': 375},
                                    has_touch=True, accept_downloads=True)
    errors = []
    def setup(page):
        page.on('pageerror', lambda error: errors.append(str(error)))
    ctx.on('page', setup)
    if raw is not None:
        # Seed only the first tab, never overwrite an actual saved fixture.
        await ctx.add_init_script(f"""if (window === window.top && location.origin !== 'null' && !localStorage.getItem('verbogyo') && !localStorage.getItem('fixture_seeded')) {{
          localStorage.setItem('verbogyo', {json.dumps(raw)});
          localStorage.setItem('fixture_seeded', '1');
        }}""")
    return ctx, errors

async def page(ctx):
    p = await ctx.new_page()
    p.set_default_timeout(12000)
    await p.goto(URL)
    await p.locator('nav').wait_for()
    return p

async def raw_state(p):
    return await p.evaluate("JSON.parse(localStorage.getItem('verbogyo'))")

async def wait_state(p, expression):
    await p.wait_for_function(f"() => {{ const s = JSON.parse(localStorage.getItem('verbogyo')); return s && ({expression}); }}")

async def swap_tabs(browser):
    ctx, errors = await context(browser, json.dumps(SEED))
    try:
        a, b = await page(ctx), await page(ctx)
        await a.locator('nav button').nth(1).click()
        await a.get_by_role('button', name='Bömbölő Béla', exact=True).click()
        await b.get_by_role('button', name='Beállítások', exact=True).click()
        await expect(b.get_by_role('switch', name='Sebzésszámok')).to_have_attribute('aria-checked', 'true')
        # Suppress just B's storage event to reproduce the stale-tab regression,
        # while leaving A and the other scenarios on ordinary live sync.
        await b.evaluate("""window.addEventListener('storage', e => e.stopImmediatePropagation(), true)""")
        await a.get_by_role('button', name='Feloldás 1000 Aranyfogért').click()
        await wait_state(a, 's.characters?.includes(1) && s.gold === 4000')
        await b.get_by_role('switch', name='Sebzésszámok').click()
        await wait_state(b, 's.settings.numbers === false && s.characters?.includes(1) && s.gold === 4000')
        # Active A tab receives a real storage event and the setting updates in its UI.
        await a.get_by_role('button', name='Beállítások', exact=True).click()
        await expect(a.get_by_role('switch', name='Sebzésszámok')).to_have_attribute('aria-checked', 'false')
        await a.reload()
        s = await raw_state(a)
        assert s['characters'] == [0, 1] and s['gold'] == 4000 and s['settings']['numbers'] is False, s
        assert isinstance(s['rev'], int) and s['rev'] >= 2 and s['writer'], s
        assert not errors, errors
    except Exception:
        await evidence(ctx, 'ketlapos')
        raise
    finally:
        await ctx.close()

async def near_simultaneous_runs(browser):
    ctx, errors = await context(browser, json.dumps(SEED))
    try:
        a, b = await page(ctx), await page(ctx)
        prepare = """async (gold) => {
          const base = location.pathname.replace(/\\/?$/, '/');
          const { Room } = await import(base + 'src/engine/Room.ts');
          const { SkillSystem } = await import(base + 'src/engine/SkillSystem.ts');
          const { getState } = await import(base + 'src/store/gameStore.ts');
          const profileId = getState().profile;
          const canvas = document.createElement('canvas');
          canvas.style.cssText = 'width:640px;height:360px'; document.body.appendChild(canvas);
          const room = new Room(canvas, () => ({god:false,kill:false,speed:1}), () => {}, () => {},
            new SkillSystem(Math.random, profileId), {profileId,level:1,mode:'campaign',trial:{day:1,world:0,mutator:0}});
          room.loop.stop(); // Deterministic fixture: stop simulation, retain live profile lease.
          room.hud.gold = gold;
          window.finishFixtureRun = async () => { await room.finish(true); room.destroy(); canvas.remove(); };
        }"""
        await asyncio.gather(a.evaluate(prepare, 123), b.evaluate(prepare, 321))
        # Both actual Room.finish calls begin in independent tabs. They must
        # serialize against current localStorage, preserving both rewards.
        await asyncio.gather(a.evaluate('window.finishFixtureRun()'), b.evaluate('window.finishFixtureRun()'))
        await wait_state(a, 's.gold === 5444 && s.gems === 12 && s.shards === 24 && s.unlocked === 2')
        await b.reload()
        s = await raw_state(b)
        assert (s['gold'], s['gems'], s['shards'], s['unlocked']) == (5444,12,24,2), s
        assert not errors, errors
    except Exception:
        await evidence(ctx, 'ket-futam')
        raise
    finally:
        await ctx.close()

async def quarantine(browser, raw, name):
    ctx, errors = await context(browser, raw)
    try:
        a = await page(ctx)
        modal = a.get_by_role('alertdialog', name='Mentés helyreállítása')
        await expect(modal).to_be_visible()
        # Try an actual update while recovery is active; no normal write may replace raw data.
        result = await a.evaluate("""async () => {
          const base = location.pathname.replace(/\\/?$/, '/');
          const {updateSettings} = await import(base+'src/store/gameStore.ts');
          return await updateSettings({numbers:false});
        }""")
        assert result is False
        assert await a.evaluate("localStorage.getItem('verbogyo')") == raw
        await a.wait_for_function("(raw) => JSON.parse(localStorage.getItem('verbogyo_save_quarantine') || '{}').snapshots?.some(s => s.raw === raw)", arg=raw)
        async with a.expect_download() as download:
            await modal.get_by_role('button', name='Nyers mentés exportálása (JSON)').click()
        file = await (await download.value).path()
        assert Path(file).read_text(encoding='utf-8') == raw
        # The clean-profile action is explicit and preserves the quarantined bytes.
        a.once('dialog', lambda dialog: dialog.dismiss())
        await modal.get_by_role('button', name='Új tiszta profil indítása (jóváhagyva)').click()
        await expect(modal).to_be_visible()
        assert await a.evaluate("localStorage.getItem('verbogyo')") == raw
        a.once('dialog', lambda dialog: dialog.accept())
        async with a.expect_navigation(wait_until='load'):
            await modal.get_by_role('button', name='Új tiszta profil indítása (jóváhagyva)').click()
        await a.locator('.camp').wait_for()
        await expect(modal).to_have_count(0)
        await wait_state(a, 's.version === 2 && s.gold === 500')
        await a.wait_for_function("(raw) => JSON.parse(localStorage.getItem('verbogyo_save_quarantine') || '{}').snapshots?.some(s => s.raw === raw)", arg=raw)
        assert not errors, errors
    except Exception:
        await evidence(ctx, name)
        raise
    finally:
        await ctx.close()

async def focus_inside(p, loc):
    assert await loc.evaluate('(e) => e.contains(document.activeElement)'), await p.evaluate('document.activeElement.outerHTML')

async def focus(browser):
    ctx, errors = await context(browser, json.dumps(SEED))
    try:
        p = await page(ctx)
        nav = p.locator('nav button')
        for i in range(1, 8):
            source = nav.nth(i)
            await source.click()
            panel = p.locator('.panel')
            heading = panel.get_by_role('heading', level=2).first
            await expect(heading).to_be_focused()
            await expect(source).to_have_attribute('aria-current', 'page')
            await p.keyboard.press('Tab')
            await focus_inside(p, panel)
            if i % 2:
                await p.keyboard.press('Escape')
            else:
                await panel.get_by_role('button', name='Bezárás', exact=True).click()
            await expect(panel).to_have_count(0)
            await expect(source).to_be_focused()
        await nav.nth(7).click()
        trigger = p.get_by_role('button', name=re.compile('MINDEN TÖRLÉSE'))
        await p.evaluate("localStorage.setItem('megtartando_idegen_kulcs', 'érintetlen')")
        before = await p.evaluate("localStorage.getItem('verbogyo')")
        for step in (1,2):
            await trigger.click()
            modal = p.get_by_role('alertdialog', name='Minden mentést törölsz?')
            if step == 2:
                await modal.get_by_role('button', name='Folytatás').click()
                modal = p.get_by_role('alertdialog', name='Utolsó figyelmeztetés!')
            await expect(modal).to_be_visible()
            await expect(modal).to_have_attribute('aria-modal','true')
            cancel = modal.get_by_role('button', name='Mégse')
            danger = modal.get_by_role('button', name='Végleges törlés' if step == 2 else 'Folytatás')
            await expect(cancel).to_be_focused()
            await p.keyboard.press('Shift+Tab')
            await expect(danger).to_be_focused()
            await p.keyboard.press('Tab')
            await expect(cancel).to_be_focused()
            await p.keyboard.press('Tab')
            await expect(danger).to_be_focused()
            await p.keyboard.press('Tab')
            await expect(cancel).to_be_focused()
            await p.keyboard.press('Escape')
            await expect(modal).to_have_count(0)
            await expect(trigger).to_be_focused()
            assert await p.evaluate("localStorage.getItem('verbogyo')") == before
        # Mégse also restores focus, independently of Escape.
        await trigger.click()
        await p.get_by_role('alertdialog').get_by_role('button', name='Folytatás').click()
        await p.get_by_role('alertdialog').get_by_role('button', name='Mégse').click()
        await expect(trigger).to_be_focused()
        await trigger.click()
        await p.get_by_role('alertdialog').get_by_role('button', name='Folytatás').click()
        async with p.expect_navigation(wait_until='load'):
            await p.get_by_role('alertdialog').get_by_role('button', name='Végleges törlés').click()
        await expect(p.locator('.camp')).to_be_visible()
        assert await p.evaluate("localStorage.getItem('megtartando_idegen_kulcs')") == 'érintetlen'
        assert await p.evaluate("localStorage.getItem('verbogyo')") is None
        # Complete a real wave before testing the draft; a fresh character
        # starts in combat, and browser simulation speed differs.
        await p.locator('nav button').nth(7).click()
        for label in ['Halhatatlanság', 'Együtéses ölés']:
            await p.get_by_role('switch', name=label).click()
        await p.get_by_text('3×', exact=True).click()
        await p.locator('.panel').get_by_role('button', name='Bezárás').click()
        await p.locator('.launch').click()
        draft = p.locator('.draft')
        await expect(draft).to_be_visible(timeout=30000)
        await expect(draft).to_have_attribute('aria-modal','true')
        assert await draft.get_attribute('aria-labelledby')
        await focus_inside(p, draft)
        for key in ['Shift+Tab','Tab','Tab','Tab','Tab','Tab','Tab']:
            await p.keyboard.press(key)
            await focus_inside(p, draft)
        await draft.locator('.choices button').first.click()
        pause = p.get_by_role('button', name='Szünet / Kezelőpult')
        await pause.click()
        paused = p.get_by_role('dialog', name='Szünet', exact=True)
        await expect(paused).to_be_visible()
        assert await paused.get_attribute('aria-labelledby')
        for key in ['Shift+Tab','Tab','Tab','Tab','Tab','Tab','Tab']:
            await p.keyboard.press(key)
            await focus_inside(p, paused)
        await paused.get_by_role('button', name='Beállítások').click()
        await expect(p.locator('.panel h2')).to_be_focused()
        await p.keyboard.press('Escape')
        await expect(paused.get_by_role('button', name='Beállítások')).to_be_focused()
        await p.keyboard.press('Escape')
        await expect(pause).to_be_focused()
        assert not errors, errors
    except Exception:
        await evidence(ctx, 'fokusz')
        raise
    finally:
        await ctx.close()

async def evidence(ctx, name):
    OUT.mkdir(parents=True, exist_ok=True)
    for i, p in enumerate(ctx.pages):
        try:
            await p.screenshot(path=OUT / f'{name}-{i}.png', timeout=5000)
        except Exception:
            pass

async def main():
    async with async_playwright() as pw:
        kind = os.getenv('BROWSER', 'chromium')
        path = os.getenv('CHROMIUM_PATH') if kind == 'chromium' else None
        browser = await getattr(pw, kind).launch(executable_path=path)
        try:
            for name, case in [('Két böngészőlap', swap_tabs), ('Két futam egyidejű lezárása', near_simultaneous_runs),
                ('v99 karantén', lambda b: quarantine(b, '{"version":99,"gold":87654,"extra":"future"}', 'v99')),
                ('Sérült JSON karantén', lambda b: quarantine(b, '{broken json', 'serult')),
                ('Fókusz és célzott reset', focus)]:
                await case(browser)
                print(f'{kind}: {name} — PASS', flush=True)
        finally:
            await browser.close()

if __name__ == '__main__':
    asyncio.run(main())
