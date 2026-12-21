"""E1-02: real, cross-document Web Locks cancellation and commit UI.

Each case uses a fresh synthetic browser context; no existing player data is read.
"""
import asyncio
import json
import os
from pathlib import Path
import re

from playwright.async_api import async_playwright, expect
from save_focus_browser import context, page, SEED

LOCK = 'verbogyo-save-write'
OUT = Path(os.getenv('SCREENSHOT_DIR', 'test-results/e1-reset'))


async def snapshots(p):
    return await p.evaluate("""() => ({
        primary: localStorage.getItem('verbogyo'),
        guard: localStorage.getItem('verbogyo_save_guard'),
        foreign: localStorage.getItem('foreign-app-e1')
    })""")


async def hold_lock(p):
    await p.evaluate("""async (name) => {
        let acquired;
        const ready = new Promise(resolve => acquired = resolve);
        const release = new Promise(resolve => window.releaseResetTestLock = resolve);
        window.resetTestLock = navigator.locks.request(name, async () => {
            acquired();
            await release;
        });
        await ready;
    }""", LOCK)


async def release_lock(p):
    await p.evaluate("""async () => {
        window.releaseResetTestLock?.();
        await window.resetTestLock;
    }""")


async def open_confirmation(p):
    trigger = p.get_by_role('button', name=re.compile('MINDEN TÖRLÉSE'))
    await trigger.click()
    await p.get_by_role('alertdialog').get_by_role('button', name='Folytatás').click()
    modal = p.get_by_role('alertdialog', name='Utolsó figyelmeztetés!')
    await expect(modal.get_by_role('button', name='Mégse')).to_be_focused()
    return trigger, modal


async def wait_for_request(p):
    # Confirm that the action reached the real browser lock queue, not just UI.
    await p.wait_for_function("""async (name) => {
        const state = await navigator.locks.query();
        return state.held.some(lock => lock.name === name)
            && state.pending.some(lock => lock.name === name);
    }""", arg=LOCK)


async def run_case(browser, cancel):
    ctx, errors = await context(browser, json.dumps({
        **SEED, 'rev': 42, 'writer': 'e1-fixture', 'profile': 'e1-reset-fixture',
        'unlocked': 12, 'level': 12,
    }))
    holder = None
    held = False
    try:
        a = await page(ctx)
        # Seed two matching durable copies and an unrelated key.
        await a.evaluate("""() => {
            const raw = localStorage.getItem('verbogyo');
            localStorage.setItem('verbogyo_save_guard', raw);
            localStorage.setItem('foreign-app-e1', 'unchanged');
        }""")
        await a.reload()
        holder = await page(ctx)
        before = await snapshots(a)
        await a.locator('nav button').nth(7).click()
        trigger, modal = await open_confirmation(a)
        await hold_lock(holder)
        held = True
        navigation = []
        a.on('framenavigated', lambda frame: navigation.append(frame.url) if frame == a.main_frame else None)

        # Inspect the actual destructive write synchronously, before its real
        # underlying storage operation, including disabled controls and Esc.
        await a.evaluate("""() => {
            const remove = Storage.prototype.removeItem;
            Storage.prototype.removeItem = function(key) {
                if (key === 'verbogyo') {
                    const dialog = document.querySelector('[role=alertdialog]');
                    const buttons = [...(dialog?.querySelectorAll('button') ?? [])];
                    const cancel = buttons.find(b => b.textContent.trim() === 'Mégse');
                    const confirm = buttons.find(b => b.textContent.trim() === 'Végleges törlés');
                    const trace = JSON.parse(sessionStorage.getItem('e1-reset-commit-trace') ?? '[]');
                    cancel?.click();
                    dialog?.dispatchEvent(new KeyboardEvent('keydown', {
                        key:'Escape', code:'Escape', bubbles:true, cancelable:true
                    }));
                    trace.push({
                        cancelDisabled: !!cancel?.disabled,
                        confirmDisabled: !!confirm?.disabled,
                        busyText: dialog?.textContent.includes('Törlés folyamatban...'),
                        focusInside: !!dialog?.contains(document.activeElement),
                        modalStillOpen: !!dialog?.isConnected,
                    });
                    sessionStorage.setItem('e1-reset-commit-trace', JSON.stringify(trace));
                }
                return remove.call(this, key);
            };
        }""")
        await modal.get_by_role('button', name='Végleges törlés').click()
        await expect(modal.get_by_role('status')).to_contain_text('még megszakítható')
        await expect(modal.get_by_role('button', name='Végleges törlés')).to_be_disabled()
        await expect(modal.get_by_role('button', name='Mégse')).to_be_focused()
        await wait_for_request(a)
        assert await snapshots(a) == before

        if cancel:
            if cancel == 'button':
                await modal.get_by_role('button', name='Mégse').click()
            else:
                await a.keyboard.press('Escape')
            await expect(modal).to_have_count(0)
            await expect(trigger).to_be_focused()

            # Reopen while the previous asynchronous request may be completing.
            # A canceled request must never close a later confirmation.
            trigger, replacement = await open_confirmation(a)
            await release_lock(holder)
            held = False
            await a.evaluate(r"""async () => {
                const base = location.pathname.replace(/\/?$/, '/');
                const {flushSaves} = await import(base+'src/store/gameStore.ts');
                await flushSaves();
            }""")
            assert await snapshots(a) == before, (before, await snapshots(a))
            assert await a.evaluate("sessionStorage.getItem('e1-reset-commit-trace')") is None
            assert not navigation, navigation
            await expect(replacement).to_be_visible()
            await expect(replacement.get_by_role('button', name='Mégse')).to_be_focused()
            await replacement.get_by_role('button', name='Mégse').click()
        else:
            async with a.expect_navigation(wait_until='load'):
                await release_lock(holder)
                held = False
            await expect(a.locator('.camp')).to_be_visible()
            after = await snapshots(a)
            assert after['primary'] is None and after['foreign'] == 'unchanged', after
            guard = json.loads(after['guard'])
            assert guard['rev'] == 43 and guard['profile'] != 'e1-reset-fixture', guard
            trace = await a.evaluate("JSON.parse(sessionStorage.getItem('e1-reset-commit-trace') ?? '[]')")
            assert trace == [{
                'cancelDisabled': True, 'confirmDisabled': True, 'busyText': True,
                'focusInside': True, 'modalStillOpen': True,
            }], trace
            assert len(navigation) == 1, navigation
        assert not errors, errors
    except Exception:
        OUT.mkdir(parents=True, exist_ok=True)
        for i, p in enumerate(ctx.pages):
            try:
                await p.screenshot(path=OUT / f'{cancel or "commit"}-{i}.png', timeout=5000)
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


async def main():
    async with async_playwright() as pw:
        kind = os.getenv('BROWSER', 'chromium')
        path = os.getenv('CHROMIUM_PATH') if kind == 'chromium' else None
        browser = await getattr(pw, kind).launch(executable_path=path)
        try:
            for cancel in ('button', 'escape', None):
                await run_case(browser, cancel)
                print(f'{kind}: E1 reset {cancel or "commit"} — PASS', flush=True)
        finally:
            await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
