"""E1: explicit profile leases through camp, active/terminal rooms and recovery.

Real application UI, synthetic profiles only; stop the clock for deterministic victory
or lethal damage, but retain the actual Room/store/lock implementations.
"""
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright, expect

URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
OUT = Path(os.getenv("SCREENSHOT_DIR", "test-results/e1-profile"))
SEED = {"version":2,"profile":"e1-test-profile","rev":2,"gold":123456,"gems":60,
        "shards":20,"level":490,"unlocked":490,
        "settings":{"numbers":True,"music":0,"sound":0}}

async def tabs(browser):
    ctx = await browser.new_context(viewport={"width":667,"height":375},has_touch=True)
    errors = []
    ctx.on("page", lambda p: p.on("pageerror",lambda exc: errors.append(str(exc))))
    await ctx.add_init_script(f"""
      window.addEventListener('storage', e => {{
        if(window.e1SuppressStorage) e.stopImmediatePropagation();
      }}, true);
      if (window===window.top && location.origin!=='null' && !localStorage.getItem('fixture_seeded')) {{
        localStorage.setItem('verbogyo', {json.dumps(json.dumps(SEED))});
        localStorage.setItem('fixture_seeded','1');
      }}
    """)
    a, b = await ctx.new_page(), await ctx.new_page()
    for p in (a,b):
        p.set_default_timeout(12000)
        await p.goto(URL)
        await p.locator(".camp").wait_for()
        await p.evaluate(r"""async () => {
          const prefix = location.pathname.replace(/\/?$/, '/')+'src/';
          window.e1Store = await import(prefix+'store/gameStore.ts');
          const { Room } = await import(prefix+'engine/Room.ts');
          const original = Room.prototype.draw;
          Room.prototype.draw = function() { window.e1Room=this; return original.call(this); };
          window.e1Snapshot = () => [
            localStorage.getItem('verbogyo'), localStorage.getItem('verbogyo_save_guard'),
          ];
        }""")
    return ctx, a, b, errors

async def launch(a, mode):
    await a.locator({"campaign":".launch","daily":".modes .daily","endless":".modes .endless"}[mode]).click()
    await a.wait_for_function("() => !!window.e1Room && !e1Room.destroyed")
    await a.evaluate("""() => {
      e1Room.loop.stop(); e1Room.grant(6); e1Room.paidRevived=true;
      e1Room.stats.hit(777,'teszt'); e1Room.hud.gold=123;
      if (e1Room.profileId!==e1Room.run.profileId ||
          e1Room.profileId!==e1Room.skills.profileId ||
          e1Room.profileId!==e1Room.carry.profileId ||
          e1Room.profileId!==e1Room.stats.profileId) throw Error('Hiányos profilbélyeg');
    }""")

async def replacement(b, operation):
    return await b.evaluate("""async operation => {
      const s = e1Store;
      if (operation==='reset') {
        if (!await s.clearSave()) throw Error('Reset fixture failed');
      } else {
        const fresh = s.parseSave(JSON.stringify({version:2,gold:4321,gems:30,shards:20,unlocked:2,level:2}));
        if (!await s.write(fresh)) throw Error('Import fixture failed');
      }
      return e1Snapshot();
    }""", operation)

async def suppress_storage(a):
    await a.evaluate("window.e1SuppressStorage=true")

async def test_continuation(browser, operation, mode="campaign"):
    ctx,a,b,errors = await tabs(browser)
    try:
        await launch(a,mode)
        await a.evaluate("e1Room.finish(true)")
        nxt = a.get_by_role("button",name="Következő szint")
        await expect(nxt).to_be_visible()
        # Ensure B saw the successful reward transaction before replacing it.
        await b.wait_for_function("() => e1Store.getState().unlocked===491" if mode=="campaign"
                                  else "() => e1Store.getState().records.daily===1")
        # Stale-render case: a suppressed storage event leaves the old Next button
        # clickable until its synchronous profile read rejects it.
        await suppress_storage(a)
        pair = await replacement(b, operation)
        await expect(nxt).to_be_visible()
        await nxt.click()
        await expect(a.locator(".camp")).to_be_visible()
        await expect(a.get_by_role("status").filter(has_text="A mentési profil megváltozott")).to_be_visible()
        assert await a.evaluate("e1Snapshot()")==pair
        assert await a.evaluate("e1Room.destroyed") is True
        assert await a.evaluate(r"""async () => {
          const base = location.pathname.replace(/\/?$/, '/')+'src/';
          const { Room, ProfileChangedError }=await import(base+'engine/Room.ts');
          const {SkillSystem}=await import(base+'engine/SkillSystem.ts');
          const old=e1Room;
          const c=document.createElement('canvas');
          const profileId=e1Store.getState().profile;
          let rejected=0;
          try { new Room(c,()=>({god:false,kill:false,speed:1}),()=>{},()=>{},old.skills,old.run,old.carry); }
          catch(e){ if(e instanceof ProfileChangedError)rejected++;else throw e; }
          try { new Room(c,()=>({god:false,kill:false,speed:1}),()=>{},()=>{},
            new SkillSystem(Math.random,profileId),{...old.run,profileId},old.carry); }
          catch(e){ if(e instanceof ProfileChangedError)rejected++;else throw e; }
          return rejected===2;
        }""")
        expected = 1 if operation=="reset" else 2
        assert await a.evaluate("e1Store.getState().unlocked")==expected
        assert await a.evaluate("e1Store.getState().level")==expected
        await a.evaluate("window.previousRoom=e1Room; window.e1Room=null")
        await a.locator(".launch").click()
        await a.wait_for_function("() => !!e1Room && e1Room!==previousRoom")
        assert await a.evaluate("""() => e1Room.profileId!==previousRoom.profileId &&
          e1Room.level===e1Store.getState().level && e1Room.skills.total===0 &&
          e1Room.stats.total===0 && !e1Room.paidRevived""")
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        for i,page in enumerate(ctx.pages):
            try: await page.screenshot(path=OUT/f"e1-failed-{i}.png",timeout=2000)
            except Exception: pass
        raise
    finally:
        await ctx.close()

async def normal_launch_cap(browser):
    ctx,a,b,errors=await tabs(browser)
    try:
        await suppress_storage(a)
        await b.evaluate("e1Store.update(s=>{s.unlocked=2;s.level=2;})")
        await a.locator(".launch").click()
        await expect(a.locator(".camp")).to_be_visible()
        await a.wait_for_function("() => e1Store.getState().unlocked===2")
        assert await a.evaluate("!window.e1Room")
        assert await a.evaluate("JSON.parse(localStorage.verbogyo).unlocked") == 2
        await a.locator("nav button").nth(7).click()
        # Only this explicit admin action may unlock the chosen level.
        await a.locator(".panel input[type=number]").fill("500")
        await a.get_by_role("button",name="Ugrás",exact=True).click()
        await a.wait_for_function("() => window.e1Room?.level===500")
        assert await a.evaluate("e1Store.getState().unlocked")==500
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        for i,page in enumerate(ctx.pages):
            try: await page.screenshot(path=OUT/f"e1-failed-{i}.png",timeout=2000)
            except Exception: pass
        raise
    finally:
        await ctx.close()

async def test_active(browser, mode, operation):
    ctx,a,b,errors=await tabs(browser)
    try:
        await launch(a, mode)
        pair=await replacement(b, operation)
        # Ordinary storage event must stop and tear down active rooms without
        # a click, regardless of the game mode.
        await expect(a.locator(".camp")).to_be_visible()
        assert await a.evaluate("e1Room.destroyed")
        assert await a.evaluate("e1Room.grant(7)") is False
        await a.evaluate("""async () => {
          await e1Room.finish(true);
          await e1Room.payRevive();
          await e1Store.flushSaves();
        }""")
        assert await a.evaluate("e1Snapshot()")==pair
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        for i,page in enumerate(ctx.pages):
            try: await page.screenshot(path=OUT/f"e1-failed-{i}.png",timeout=2000)
            except Exception: pass
        raise
    finally:
        await ctx.close()

async def hold_lock(b):
    await b.evaluate("""() => {
      window.lockReady=false; window.releaseE1=null;
      void navigator.locks.request('verbogyo-save-write',()=>new Promise(resolve=>{
        window.releaseE1=resolve;window.lockReady=true;
      }));
    }""")
    await b.wait_for_function("() => lockReady")

async def queue_import(b):
    await b.evaluate("""() => {
      window.replacePromise=e1Store.write(e1Store.parseSave(JSON.stringify({
        version:2,level:2,unlocked:2,gold:4321,gems:42,shards:20
      })));
    }""")
    await b.wait_for_function("""async () => (await navigator.locks.query()).pending
      .some(l=>l.name==='verbogyo-save-write')""")

async def pending_action(browser, action):
    ctx,a,b,errors=await tabs(browser)
    try:
        if action=="revive":
            await launch(a, "campaign")
            await a.evaluate("""() => {
              e1Room.paidRevived=false; e1Room.hud.hp=1; e1Room.invulnerable=0;
              e1Room.hero.evasion=0; e1Room.gear.loadout.effects.guard=0;
              e1Room.hurt();
            }""")
            await expect(a.get_by_role("alertdialog",name="VISSZATÉRÉS A HÚSDARÁLÓBA?")).to_be_visible()
        await hold_lock(b)
        await queue_import(b)
        await suppress_storage(a)
        if action=="revive":
            await a.get_by_role("button",name="Újraéledés (15 Vérgyémánt)").click()
        else:
            await a.locator(".launch").click()
        await b.wait_for_function("""async () =>
          (await navigator.locks.query()).pending.filter(l=>l.name==='verbogyo-save-write').length>=2""")
        await b.evaluate("releaseE1()")
        assert await b.evaluate("replacePromise") is True
        await expect(a.locator(".camp")).to_be_visible()
        await a.wait_for_function("() => e1Store.getState().level===2")
        assert await a.evaluate("e1Store.getState().unlocked")==2
        assert await a.evaluate("e1Store.getState().gems")==42
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        for i,page in enumerate(ctx.pages):
            try: await page.screenshot(path=OUT/f"e1-failed-{i}.png",timeout=2000)
            except Exception: pass
        raise
    finally:
        await ctx.close()

async def pending_same_profile_recovery(browser, action):
    ctx,a,b,errors=await tabs(browser)
    try:
        await launch(a,"campaign")
        if action=="revive":
            await a.evaluate("""() => {
              e1Room.paidRevived=false;e1Room.hud.hp=1;e1Room.invulnerable=0;
              e1Room.hero.evasion=0;e1Room.gear.loadout.effects.guard=0;
              e1Room.hurt();
            }""")
            await expect(a.get_by_role("alertdialog",name="VISSZATÉRÉS A HÚSDARÁLÓBA?")).to_be_visible()
        await hold_lock(b)
        original=await b.evaluate("e1Snapshot()")
        if action=="finish":
            await a.evaluate("() => {window.pendingFinish=e1Room.finish(true)}")
        else:
            await a.get_by_role("button",name="Újraéledés (15 Vérgyémánt)").click()
        await b.wait_for_function("""async () =>
          (await navigator.locks.query()).pending.some(l=>l.name==='verbogyo-save-write')""")
        await b.evaluate("localStorage.setItem('verbogyo','{broken-e1')")
        modal=a.get_by_role("alertdialog",name="Mentés helyreállítása")
        await expect(modal).to_be_visible()
        # Repair the same profile but suppress A's storage event. Its queued
        # callback sees a valid pair while the recovery overlay is still open.
        await suppress_storage(a)
        await b.evaluate("""([primary,guard]) => {
          if(primary===null)localStorage.removeItem('verbogyo'); else localStorage.setItem('verbogyo',primary);
          if(guard===null)localStorage.removeItem('verbogyo_save_guard'); else localStorage.setItem('verbogyo_save_guard',guard);
        }""",original)
        await b.evaluate("releaseE1()")
        await expect(modal).to_have_count(0)
        if action=="finish":
            await expect(a.get_by_role("heading",name="Győzelem!",exact=True)).to_be_visible()
            await a.evaluate("e1Store.flushSaves()")
            assert await a.evaluate("e1Store.getState().gold")==SEED["gold"]+123
            assert await a.evaluate("e1Store.getState().unlocked")==491
            assert await a.evaluate("e1Room.stats.rewardGold")==123
        else:
            # No debit while blocked; the exact same free choice remains retryable.
            button=a.get_by_role("button",name="Újraéledés (15 Vérgyémánt)")
            await expect(button).to_be_enabled()
            assert await a.evaluate("e1Store.getState().gems")==SEED["gems"]
            await button.click()
            await a.wait_for_function("() => e1Room.mode==='fight'")
            assert await a.evaluate("e1Store.getState().gems")==SEED["gems"]-15
        assert await a.evaluate("e1Store.getState().profile")==SEED["profile"]
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        for i,page in enumerate(ctx.pages):
            try: await page.screenshot(path=OUT/f"e1-recovery-race-failed-{i}.png",timeout=2000)
            except Exception: pass
        raise
    finally:
        await ctx.close()

async def recovery_input(browser):
    ctx,a,b,errors=await tabs(browser)
    try:
        await launch(a,"endless")
        await a.evaluate("""() => {
          // Resume real simulation, so a failed input gate would actually move/damage.
          e1Room.loop.start(); e1Room.controls.keys.add('KeyD');
        }""")
        # Install a corrupted active save, preserving the good previous bytes.
        before=await b.evaluate("e1Snapshot()")
        await b.evaluate("localStorage.setItem('verbogyo','{broken-e1')")
        modal=a.get_by_role("alertdialog",name="Mentés helyreállítása")
        await expect(modal).to_be_visible()
        snapshot=await a.evaluate("""() => [e1Room.player.x,e1Room.player.y,e1Room.hud.hp,e1Room.stats.seconds,
          e1Room.controls.keys.size,e1Room.controls.left.id,e1Room.controls.right.id,e1Room.mode]""")
        assert snapshot[4:]==[0,-1,-1,"pause"],snapshot
        # Keyboard, mouse and touch all target the ordinary UI while the overlay is topmost.
        for key in ["d","ArrowRight","Space","Escape"]:
            await a.keyboard.press(key)
        await a.mouse.click(20,100)
        await a.touchscreen.tap(50,200)
        await a.evaluate("""() => {
          // Programmatic dispatch checks the low-level listener in addition to the overlay hit targets.
          const c=e1Room.canvas;
          c.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:12,clientX:50,clientY:200,bubbles:true}));
          c.dispatchEvent(new PointerEvent('pointermove',{pointerType:'touch',pointerId:12,clientX:125,clientY:200,bubbles:true}));
          window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowRight',bubbles:true}));
        }""")
        await a.wait_for_timeout(250)
        now=await a.evaluate("""() => [e1Room.player.x,e1Room.player.y,e1Room.hud.hp,e1Room.stats.seconds,
          e1Room.controls.keys.size,e1Room.controls.left.id,e1Room.controls.right.id,e1Room.mode]""")
        assert now==snapshot,(snapshot,now)
        assert await b.evaluate("e1Snapshot()")==["{broken-e1",before[1]]
        await b.evaluate("""([primary,guard]) => {
          if(primary===null)localStorage.removeItem('verbogyo'); else localStorage.setItem('verbogyo',primary);
          if(guard===null)localStorage.removeItem('verbogyo_save_guard'); else localStorage.setItem('verbogyo_save_guard',guard);
        }""",before)
        await expect(modal).to_have_count(0)
        pause=a.get_by_role("dialog",name="Szünet",exact=True)
        await expect(pause).to_be_visible()
        assert await a.evaluate("e1Room.mode")=="pause"
        await expect(pause.get_by_role("button",name="Folytatás")).to_be_visible()
        await pause.get_by_role("button",name="Folytatás").click()
        await a.wait_for_function("() => e1Room.mode==='fight'")
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        for i,page in enumerate(ctx.pages):
            try: await page.screenshot(path=OUT/f"e1-failed-{i}.png",timeout=2000)
            except Exception: pass
        raise
    finally:
        await ctx.close()

async def main():
    browser_kind=os.getenv("BROWSER","chromium")
    async with async_playwright() as p:
        browser=await getattr(p,browser_kind).launch(
            executable_path=os.getenv("CHROMIUM_PATH") if browser_kind=="chromium" else None)
        try:
            for operation in ("reset","import"):
                await test_continuation(browser,operation)
                print(f"{browser_kind}: elavult 490. szint folytatása / {operation} — PASS",flush=True)
            await test_continuation(browser,"import","daily")
            print(f"{browser_kind}: elavult napi szoba folytatása / import — PASS",flush=True)
            await normal_launch_cap(browser)
            print(f"{browser_kind}: normál indítás nem old fel; explicit kezelőpult-ugrás igen — PASS",flush=True)
            for mode,operation in (("campaign","import"),("daily","reset"),("endless","import")):
                await test_active(browser,mode,operation)
                print(f"{browser_kind}: aktív {mode} / {operation} — PASS",flush=True)
            for action in ("launch","revive"):
                await pending_action(browser,action)
                print(f"{browser_kind}: zárolásra váró {action} / import — PASS",flush=True)
            for action in ("finish","revive"):
                await pending_same_profile_recovery(browser,action)
                print(f"{browser_kind}: zárolt {action}, azonos profil helyreállítása — PASS",flush=True)
            await recovery_input(browser)
            print(f"{browser_kind}: helyreállítási harci bemenet 0; helyreállítás után szünet — PASS",flush=True)
        except Exception:
            OUT.mkdir(parents=True,exist_ok=True)
            for i,ctx in enumerate(browser.contexts):
                for j,page in enumerate(ctx.pages):
                    try: await page.screenshot(path=OUT/f"{browser_kind}-{i}-{j}.png",timeout=2000)
                    except Exception: pass
            raise
        finally:
            await browser.close()

if __name__=="__main__":
    asyncio.run(main())
