"""E1-03: actual recovery dialog, two raw copies, rollback and durable archive."""
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright, expect

URL = os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/')
OUT = Path(os.getenv('SCREENSHOT_DIR', 'test-results/e1-recovery'))
KEY = 'verbogyo'
GUARD = 'verbogyo_save_guard'
ARCHIVE = 'verbogyo_save_quarantine'
GOOD = json.dumps({'version': 2, 'rev': 19, 'profile': 'eredeti', 'gold': 123456})
BAD = '{broken primary'

async def boot(browser, primary, guard):
    ctx = await browser.new_context(viewport={'width': 568, 'height': 320}, accept_downloads=True, has_touch=True)
    await ctx.add_init_script(f"""if (!localStorage.getItem('e1_seeded')) {{
      localStorage.setItem('e1_seeded','1'); localStorage.setItem('other-app','kept');
      localStorage.setItem('{KEY}',{json.dumps(primary)});
      localStorage.setItem('{GUARD}',{json.dumps(guard)});
    }}""")
    p = await ctx.new_page()
    p.set_default_timeout(12000)
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    await p.goto(URL)
    modal = p.get_by_role('alertdialog', name='Mentés helyreállítása')
    await expect(modal).to_be_visible()
    await p.wait_for_function(f"() => !!localStorage.getItem('{ARCHIVE}')")
    return ctx,p,modal,errors

async def export_package(p, modal):
    async with p.expect_download() as download:
        await modal.get_by_role('button', name='Teljes helyreállítási csomag exportálása (JSON)').click()
    path = await (await download.value).path()
    return json.loads(Path(path).read_text(encoding='utf-8'))

async def pair(p):
    return await p.evaluate(f"[localStorage.getItem('{KEY}'),localStorage.getItem('{GUARD}')]")

def contains(archive, p, g):
    return any(x['raw'] == p and x['guard'] == g for x in archive['snapshots'])

async def good_guard(browser):
    ctx,p,modal,errors = await boot(browser,BAD,GOOD)
    try:
        await expect(modal.get_by_text('Érvényes', exact=False).first).to_be_visible()
        pack = await export_package(p,modal)
        assert pack['current']['raw'] == BAD and pack['current']['guard'] == GOOD
        assert contains(pack,BAD,GOOD)
        # Fault at the actual compatibility mirror after guard was written.
        await p.evaluate("""() => {
          const original = Storage.prototype.setItem;
          let fail = true;
          Storage.prototype.setItem = function(key,value){
            if (fail && key === 'verbogyo') { fail = false; throw new DOMException('quota','QuotaExceededError'); }
            return original.call(this,key,value);
          };
        }""")
        restore = modal.get_by_role('button',name='Ép védett mentés helyreállítása')
        p.once('dialog', lambda d: d.accept())
        await restore.click()
        await expect(modal.get_by_role('status').filter(has_text='bájtpontosan')).to_be_visible()
        await expect(restore).to_be_enabled()
        assert await pair(p) == [BAD,GOOD]
        assert await p.evaluate("localStorage.getItem('other-app')") == 'kept'
        assert contains(await export_package(p,modal),BAD,GOOD)
        # Clean retry restores the good data in a new profile, never the corrupt primary.
        p.once('dialog', lambda d: d.accept())
        async with p.expect_navigation(wait_until='load'):
            await restore.click()
        await expect(p.locator('.camp')).to_be_visible()
        restored = await p.evaluate("JSON.parse(localStorage.getItem('verbogyo'))")
        assert restored['gold'] == 123456 and restored['rev'] == 20 and restored['profile'] != 'eredeti'
        assert (await pair(p))[0] == (await pair(p))[1]
        assert contains(await p.evaluate(f"JSON.parse(localStorage.getItem('{ARCHIVE}'))"),BAD,GOOD)
        assert not errors,errors
    except Exception:
        OUT.mkdir(parents=True, exist_ok=True)
        await p.screenshot(path=OUT/'guard-fault.png')
        raise
    finally:
        await ctx.close()

async def dual_corruption(browser):
    g1 = '{"version":99,"gold":765432}'
    p2 = '{"version":2,"gold":"500000"}'
    g2 = 'second broken guard'
    ctx,p,modal,errors = await boot(browser,BAD,g1)
    try:
        pack = await export_package(p,modal)
        assert contains(pack,BAD,g1)
        for label,expected in [('Nyers aktív példány exportálása',BAD),('Nyers védett példány exportálása',g1)]:
            async with p.expect_download() as d:
                await modal.get_by_role('button',name=label).click()
            assert Path(await (await d.value).path()).read_text(encoding='utf-8') == expected
        b = await ctx.new_page()
        await b.goto(URL)
        await b.evaluate("(v) => {localStorage.setItem('verbogyo',v[0]);localStorage.setItem('verbogyo_save_guard',v[1]);}",[p2,g2])
        await p.wait_for_function(f"v=>JSON.parse(localStorage.getItem('{ARCHIVE}')).snapshots.some(x=>x.raw===v[0]&&x.guard===v[1])", arg=[p2,g2])
        pack2 = await export_package(p,modal)
        assert contains(pack2,BAD,g1) and contains(pack2,p2,g2)
        assert pack2['current']['raw'] == p2 and pack2['current']['guard'] == g2
        assert await pair(p) == [p2,g2]
        assert await p.evaluate("localStorage.getItem('other-app')") == 'kept'
        assert not errors,errors
    except Exception:
        OUT.mkdir(parents=True, exist_ok=True)
        await p.screenshot(path=OUT/'dual-corruption.png')
        raise
    finally:
        await ctx.close()

async def main():
    async with async_playwright() as pw:
        kind = os.getenv('BROWSER', 'chromium')
        browser = await getattr(pw,kind).launch(executable_path=os.getenv('CHROMIUM_PATH') if kind=='chromium' else None)
        try:
            await good_guard(browser)
            print(f'{kind}: ép guard helyreállítása, tükörhiba visszagörgetése — PASS',flush=True)
            await dual_corruption(browser)
            print(f'{kind}: két nyers export, több karanténpéldány — PASS',flush=True)
        finally:
            await browser.close()
if __name__ == '__main__':
    asyncio.run(main())
