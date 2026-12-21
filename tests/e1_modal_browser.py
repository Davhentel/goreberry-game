"""E1-05: actual cross-tab recovery input gate and stacked modal focus."""
import asyncio
import json
import os
from pathlib import Path
import re

from playwright.async_api import async_playwright, expect

URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
OUT = Path(os.getenv("SCREENSHOT_DIR", "test-results/e1-modal"))
PRIMARY, GUARD = "verbogyo", "verbogyo_save_guard"
SEED = json.dumps({
    "version": 2, "gold": 54321, "gems": 40, "shards": 20,
    "profile": "e1-modal-fixture", "settings": {"sound": 0, "music": 0},
})

async def pages(browser):
    context = await browser.new_context(viewport={"width": 667, "height": 375}, has_touch=True)
    await context.add_init_script(f"""if (!localStorage.getItem('fixture-seeded-e1-modal')) {{
      localStorage.setItem('{PRIMARY}', {json.dumps(SEED)});
      localStorage.setItem('fixture-seeded-e1-modal', '1');
    }}""")
    b = await context.new_page()
    await b.goto(URL)
    a = await context.new_page()
    errors = []
    a.on("pageerror", lambda error: errors.append(str(error)))
    await a.goto(URL)
    await a.locator("nav").wait_for()
    await a.bring_to_front()
    return context, a, b, errors

async def storage(page):
    return await page.evaluate(f"""() => [localStorage.getItem('{PRIMARY}'), localStorage.getItem('{GUARD}')]""")

async def corruption(other):
    await other.evaluate(f"localStorage.setItem('{PRIMARY}', '{{broken e1 modal}}')")

async def restore(other, raw):
    await other.evaluate(f"""raw => {{
      if (raw === null) localStorage.removeItem('{PRIMARY}');
      else localStorage.setItem('{PRIMARY}', raw);
    }}""", raw)

async def battle(browser, kind):
    context, a, b, errors = await pages(browser)
    try:
        # Observe the actual App-created Room without substituting its engine.
        await a.evaluate("""async () => {
          const { Room } = await import(location.pathname + 'src/engine/Room.ts');
          const step = Room.prototype.step;
          Room.prototype.step = function(...args) {
            window.e1ObservedRoom = this;
            return step.apply(this, args);
          };
        }""")
        await a.locator(".launch").click()
        await a.wait_for_function("window.e1ObservedRoom && window.e1ObservedRoom.mode === 'fight'")
        await a.keyboard.down("d")
        await a.wait_for_function("window.e1ObservedRoom.controls.keys.has('KeyD')")
        before = await storage(a)
        await corruption(b)
        modal = a.get_by_role("alertdialog", name="Mentés helyreállítása")
        await expect(modal).to_be_visible()
        await a.keyboard.up("d")

        snapshot = """() => {
          const r = window.e1ObservedRoom;
          return { x:r.player.x, y:r.player.y, hp:r.hud.hp, dash:r.hud.dash,
                   gold:r.hud.gold, mode:r.mode, keys:r.controls.keys.size,
                   left:r.controls.left.id, right:r.controls.right.id, mouse:r.controls.mouse };
        }"""
        frozen = await a.evaluate(snapshot)
        raw = await storage(a)
        assert frozen["keys"] == 0 and frozen["left"] == frozen["right"] == -1 and not frozen["mouse"], frozen
        await a.keyboard.down("d")
        await a.keyboard.press("ArrowUp")
        await a.keyboard.press("Space")
        await a.keyboard.press("Escape")
        # Try direct canvas input events as well as real screen pointer/touch input.
        await a.evaluate("""() => {
          const canvas = document.querySelector('canvas');
          for (const id of [42, 43]) for (const [type, x, y] of [['pointerdown',id===42?100:550,160],
              ['pointermove',id===42?160:600,210],['pointerup',id===42?160:600,210]]) {
            canvas.dispatchEvent(new PointerEvent(type, {pointerType:'touch',pointerId:id,
              clientX:x,clientY:y,bubbles:true,cancelable:true}));
          }
        }""")
        await a.mouse.move(40, 170)
        await a.mouse.down()
        await a.mouse.move(90, 200)
        await a.mouse.up()
        await a.touchscreen.tap(45, 220)
        await a.wait_for_timeout(650)
        await a.keyboard.up("d")
        assert await a.evaluate(snapshot) == frozen, (frozen, await a.evaluate(snapshot))
        assert await storage(a) == raw, "A harci bevitel a helyreállítás mögött mentést módosított."
        await expect(modal).to_be_visible()
        await restore(b, before[0])
        await expect(modal).to_have_count(0)
        pause = a.get_by_role("dialog", name="Szünet", exact=True)
        await expect(pause).to_be_visible()
        await expect(pause.get_by_role("heading", name="Szünet")).to_be_focused()
        await a.keyboard.press("Escape")
        await expect(pause).to_have_count(0)
        await a.wait_for_function("window.e1ObservedRoom.mode === 'fight'")
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True, exist_ok=True)
        await a.screenshot(path=OUT / f"{kind}-battle.png")
        raise
    finally:
        await context.close()

async def reset_focus(browser, kind):
    context, a, b, errors = await pages(browser)
    try:
        await a.locator("nav button").nth(7).click()
        trigger = a.get_by_role("button", name=re.compile("MINDEN TÖRLÉSE"))
        await trigger.click()
        await a.get_by_role("alertdialog").get_by_role("button", name="Folytatás").click()
        reset = a.get_by_role("alertdialog", name="Utolsó figyelmeztetés!")
        cancel = reset.get_by_role("button", name="Mégse")
        await expect(cancel).to_be_focused()
        before = await storage(a)
        await corruption(b)
        recovery = a.get_by_role("alertdialog", name="Mentés helyreállítása")
        await expect(recovery).to_be_visible()
        await expect(recovery).to_have_attribute("aria-modal", "true")
        await expect(reset).to_have_attribute("aria-modal", "false")
        for key in ["Tab", "Tab", "Shift+Tab", "Escape"]:
            await a.keyboard.press(key)
            assert await recovery.evaluate("(e) => e.contains(document.activeElement)")
        # Even a directly dispatched click on the underlying reset must not close it.
        await cancel.evaluate("(e) => e.click()")
        await expect(reset).to_be_visible()
        await expect(recovery).to_be_visible()
        await restore(b, before[0])
        await expect(recovery).to_have_count(0)
        await expect(reset).to_have_attribute("aria-modal", "true")
        await expect(cancel).to_be_focused()
        await a.keyboard.press("Escape")
        await expect(reset).to_have_count(0)
        await expect(trigger).to_be_focused()
        assert await storage(a) == before
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True, exist_ok=True)
        await a.screenshot(path=OUT / f"{kind}-reset-focus.png")
        raise
    finally:
        await context.close()

async def main():
    async with async_playwright() as pw:
        kind = os.getenv("BROWSER", "chromium")
        path = os.getenv("CHROMIUM_PATH") if kind == "chromium" else None
        browser = await getattr(pw, kind).launch(executable_path=path)
        try:
            await battle(browser, kind)
            print(f"{kind}: helyreállítás alatti harci bemenet — PASS", flush=True)
            await reset_focus(browser, kind)
            print(f"{kind}: egymásra nyíló helyreállítás és törlés, fókusz — PASS", flush=True)
        finally:
            await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
