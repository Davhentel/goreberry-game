"""Real E2 launch gate and idempotent reward receipt fault injection."""
import asyncio
import os
from pathlib import Path
from playwright.async_api import async_playwright, expect
from e1_profile_browser import URL, tabs, launch, replacement, hold_lock
OUT = Path(os.getenv("SCREENSHOT_DIR", "test-results/e2-receipt"))

async def launch_gate(browser):
    ctx = await browser.new_context(viewport={'width':667,'height':375},has_touch=True)
    try:
        await ctx.add_init_script("Object.defineProperty(navigator,'locks',{value:undefined,configurable:true});")
        a = await ctx.new_page()
        await a.goto(URL)
        await a.locator('.camp').wait_for()
        for selector in ('.launch','.modes .daily','.modes .endless'):
            await a.locator(selector).click()
            await expect(a.get_by_role('status').filter(has_text='nem támogatja a biztonságos mentést')).to_be_visible()
            await expect(a.locator('.camp')).to_be_visible()
    finally:
        await ctx.close()

async def storage_gate(browser):
    ctx,a,b,errors=await tabs(browser)
    try:
        await a.evaluate("""() => {
          const original=Storage.prototype.setItem;
          Storage.prototype.setItem=function(key,value) {
            if(key.startsWith('verbogyo_save_probe_')) throw Error('injected preflight storage fault')
            return original.call(this,key,value)
          };
        }""")
        before=await a.evaluate("e1Snapshot()")
        for selector in ('.launch','.modes .daily','.modes .endless'):
            await a.locator(selector).click()
            await expect(a.get_by_role('status').filter(has_text='A játék nem indítható')).to_be_visible()
            await expect(a.locator('.camp')).to_be_visible()
            assert not await a.evaluate("!!window.e1Room")
            assert await a.evaluate("e1Snapshot()")==before
        assert not errors,errors
    finally:
        await ctx.close()

async def receipt(browser, fault, discard=False, stale=False):
    ctx,a,b,errors=await tabs(browser)
    try:
        await a.evaluate("e1Store.update(s=>{s.level=1;s.unlocked=1})")
        await launch(a,'campaign')
        before = await a.evaluate("e1Snapshot()")
        await a.evaluate("""async key => {
          const original = Storage.prototype.setItem
          let failed = false
          Storage.prototype.setItem = function(k,v) {
            if(k===key&&!failed){failed=true;throw Error('injected E2 real write fault')}
            return original.call(this,k,v)
          }
          try {await e1Room.finish(true)}
          finally {Storage.prototype.setItem=original}
          if (!failed) throw Error('fault did not execute')
        }""",fault)
        await expect(a.get_by_role('status').filter(has_text='Győztél, de a jutalom még nincs mentve')).to_be_visible()
        next_btn=a.get_by_role('button',name='Következő szint')
        await expect(next_btn).to_be_disabled()
        await expect(a.get_by_role("button",name="Újra",exact=True)).to_be_disabled()
        assert await a.evaluate("e1Snapshot()")==before
        assert await a.evaluate("e1Store.getState().unlocked")==1
        assert await a.evaluate("e1Room.stats.rewardGold")==0
        commit=await a.evaluate("e1Room.pendingCommit.commitId")
        if stale:
            pair = await replacement(b,'import')
            await expect(a.locator('.camp')).to_be_visible()
            assert await a.evaluate("e1Snapshot()")==pair
            assert await a.evaluate("e1Room.retryPendingCommit()") is False
        elif discard:
            await a.get_by_role('button',name='Jutalom elvetése és kilépés').click()
            await expect(a.locator('.camp')).to_be_visible()
            assert await a.evaluate("e1Snapshot()")==before
        else:
            await a.get_by_role('button',name='Mentés újrapróbálása').click()
            await expect(next_btn).to_be_enabled()
            assert await a.evaluate("e1Store.getState().gold")==123456+123
            assert await a.evaluate("e1Room.stats.rewardGold")==123
            assert await a.evaluate("e1Store.getState().unlocked")==2
            assert await a.evaluate("id=>e1Store.getState().runCommits[id].gold",commit)==123
            assert not await a.evaluate("e1Room.retryPendingCommit()")
            assert await a.evaluate("e1Store.getState().gold")==123456+123
            await a.evaluate("window.oldRoom=e1Room")
            await next_btn.click()
            await a.wait_for_function("() => e1Room!==oldRoom && e1Room.level===2")
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        await a.screenshot(path=OUT/f"failure-{fault}-{discard}-{stale}.png",timeout=2000)
        raise
    finally:
        await ctx.close()

async def reroll_lock(browser):
    ctx,a,b,errors=await tabs(browser)
    try:
        await launch(a,'campaign')
        await a.evaluate("""() => {
          e1Room.skills.random=()=>0.1;
          e1Room.draft();
          if(!e1Room.skills.canReroll) throw Error('missing test choices');
        }""")
        await hold_lock(b)
        before=await a.evaluate("e1Store.getState().gold")
        await a.locator('.draft .row button').first.click()
        await expect(a.locator('.draft .choices button').first).to_be_disabled()
        await expect(a.locator('.draft .row button').last).to_be_disabled()
        assert not await a.evaluate("e1Room.grant(e1Room.skills.choices[0].id)")
        assert await a.evaluate("e1Store.getState().gold")==before
        await b.evaluate("releaseE1()")
        await expect(a.get_by_text('Az újrasorsolást felhasználtad.')).to_be_visible()
        assert await a.evaluate("e1Store.getState().gold")==before-1000
        await expect(a.locator('.draft .choices button').first).to_be_enabled()
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        await a.screenshot(path=OUT/'reroll-lock.png',timeout=2000)
        raise
    finally:
        await ctx.close()

async def main():
    kind=os.getenv('BROWSER','chromium')
    async with async_playwright() as pw:
        browser=await getattr(pw,kind).launch(executable_path=os.getenv('CHROMIUM_PATH') if kind=='chromium' else None)
        try:
            await reroll_lock(browser)
            print('paid reroll choice locked until debit PASS',flush=True)
            await launch_gate(browser)
            print('all mode unsupported Web Locks gate PASS',flush=True)
            await storage_gate(browser)
            print('all mode unavailable storage gate PASS',flush=True)
            for key,discard,stale in [('verbogyo_save_guard',False,False),('verbogyo',False,False),('verbogyo',True,False),('verbogyo',False,True)]:
                await receipt(browser,key,discard,stale)
                print(f'{key} discard={discard} stale={stale} PASS',flush=True)
        finally:
            await browser.close()
if __name__=='__main__': asyncio.run(main())
