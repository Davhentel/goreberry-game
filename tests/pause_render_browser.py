"""Canvas pause regression through the actual landscape game UI (synthetic save)."""
import asyncio
import os
from pathlib import Path

from playwright.async_api import async_playwright, expect

URL = os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/')


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        context = await browser.new_context(viewport={'width': 667, 'height': 375}, has_touch=True)
        page = await context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        # Count arena images and full arena draws, ignoring the offscreen sprite
        # caches and React overlays. '#42233f' is Room.draw's first floor fill.
        await page.add_init_script('''
          window.arenaDraws = { images: 0, frames: 0 };
          const pen = CanvasRenderingContext2D.prototype;
          const drawImage = pen.drawImage;
          const fillRect = pen.fillRect;
          const isArena = (ctx) => ctx.canvas.getAttribute('aria-label') === 'Harci aréna';
          pen.drawImage = function(...args) {
            if (isArena(this)) window.arenaDraws.images++;
            return drawImage.apply(this, args);
          };
          pen.fillRect = function(...args) {
            if (isArena(this) && this.fillStyle === '#42233f' && args[0] === 0 && args[1] === 0)
              window.arenaDraws.frames++;
            return fillRect.apply(this,args);
          };
        ''')

        async def counts():
            return await page.evaluate('window.arenaDraws')

        async def stable_for(ms):
            before = await counts()
            await page.wait_for_timeout(ms)
            after = await counts()
            assert before == after, f'Paused canvas redrew: {before} -> {after}'
            return before

        async def single_frame(before):
            await page.wait_for_function('n => window.arenaDraws.frames > n', arg=before['frames'])
            after = await stable_for(300)
            assert after['frames'] == before['frames'] + 1, (before, after)
            assert after['images'] > before['images'], (before, after)
            return after

        try:
            await page.goto(URL)
            await page.locator('.launch').click()
            pause = page.get_by_role('button', name='Szünet / Kezelőpult')
            await expect(pause).to_be_visible()
            await page.wait_for_function('window.arenaDraws.frames > 3 && window.arenaDraws.images > 0')
            await pause.click()
            paused = page.get_by_role('dialog', name='Szünet', exact=True)
            await expect(paused).to_be_visible()
            # All callbacks queued before entering pause have had time to settle.
            await page.wait_for_timeout(150)
            before = await stable_for(1810)
            print('Szünet 1,81 mp: 0 drawImage, 0 új képkocka', flush=True)
            await page.set_viewport_size({'width': 700, 'height': 390})
            before = await single_frame(before)
            print('Átméretezés: 1 képkocka', flush=True)
            await paused.get_by_role('button', name='Beállítások', exact=True).click()
            await page.get_by_role('button', name='Cuki', exact=True).click()
            await expect(page.get_by_role('button', name='Cuki', exact=True)).to_have_class('selected')
            before = await single_frame(before)
            print('Brutalitás: 1 képkocka', flush=True)
            await page.locator('.panel').get_by_role('button', name='Bezárás').click()
            await expect(paused).to_be_visible()
            assert await stable_for(300) == before
            await paused.get_by_role('button', name='Folytatás').click()
            await expect(pause).to_be_visible()
            await page.wait_for_function('n => window.arenaDraws.frames > n + 3', arg=before['frames'])
            assert (await counts())['images'] > before['images']
            print('Folytatás: normál rajzolás újraindult', flush=True)
            assert not errors, errors
        except Exception:
            screenshot = Path('test-results/pause-render/hiba.png')
            screenshot.parent.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=screenshot)
            raise
        finally:
            await context.close()
            await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
