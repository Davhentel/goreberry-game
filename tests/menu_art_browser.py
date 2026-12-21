"""Responsive artwork, old-format fallback and on-demand hero views (real UI)."""
import asyncio
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.async_api import async_playwright, expect

URL = os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/')
PORTRAITS = {'1-side.png', '1-back.png', '1-action.png'}
IDLE_GATE = '''
  window.menuIdle = new Map();
  let menuIdleId = 0;
  window.requestIdleCallback = (fn) => { window.menuIdle.set(++menuIdleId, fn); return menuIdleId; };
  window.cancelIdleCallback = (id) => window.menuIdle.delete(id);
  window.flushMenuIdle = () => {
    const work = [...window.menuIdle.values()]; window.menuIdle.clear();
    work.forEach(fn => fn({ didTimeout: false, timeRemaining: () => 50 }));
  };
'''


async def check(browser, width, height, dpr, expected, action='idle'):
    ctx = await browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=dpr,
                                    has_touch=width < 1000)
    await ctx.add_init_script(IDLE_GATE)
    page = await ctx.new_page()
    seen = set()
    errors = []
    page.on('request', lambda r: seen.add(urlparse(r.url).path.rsplit('/', 1)[-1]))
    page.on('pageerror', lambda error: errors.append(str(error)))
    if action == 'fallback':
        await page.route('**/assets/ui/*.webp', lambda route: route.abort())
    try:
        await page.goto(URL, wait_until='domcontentloaded')
        await expect(page.locator('.camp .hero img')).to_be_visible()
        await page.wait_for_function('''() => [...document.querySelectorAll('[data-menu-art], .camp .hero img')]
              .length === 3 && [...document.querySelectorAll('[data-menu-art], .camp .hero img')]
              .every(i => i.complete && i.naturalWidth > 0)''', timeout=20000)
        actual = await page.evaluate('''() => [...document.querySelectorAll('[data-menu-art]')]
                           .map(i => i.currentSrc.split('/').pop())''')
        assert actual == expected, (width, height, dpr, actual)
        assert '1-front.png' in seen and not seen.intersection(PORTRAITS), seen
        await page.wait_for_function('window.menuIdle.size > 0')
        # No eager alternative pose request before the first visual pair is decoded.
        assert not seen.intersection(PORTRAITS), seen
        if action == 'idle':
            assert 'camp.jpg' not in seen and 'title.png' not in seen, seen
            await page.evaluate('window.flushMenuIdle()')
        elif action == 'panel':
            await page.locator('.camp .hero').click()
            await expect(page.get_by_role('dialog', name='KARAKTER')).to_be_visible()
        if action != 'fallback':
            await page.wait_for_function('''() => ['1-side.png','1-back.png','1-action.png'].every(
              n => performance.getEntriesByType('resource').some(r => r.name.endsWith(n)))''')
            assert PORTRAITS.issubset(seen), seen
        if action == 'panel':
            await page.get_by_role('button', name='Jobbra forgatás').click()
            await expect(page.locator('.carousel img')).to_have_attribute('src', urlparse(URL).path + 'assets/characters/1-side.png')
            await page.wait_for_function('''() => {
                const img=document.querySelector('.carousel img'); return img?.complete && img.naturalWidth > 0;
            }''')
        assert not errors, errors
        print(f'{width}×{height} @{dpr}x {action}: {actual} — PASS', flush=True)
    except Exception:
        path = Path(f'test-results/menu-art/{width}-{action}.png')
        path.parent.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=path)
        raise
    finally:
        await ctx.close()


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        try:
            await check(browser, 667, 375, 2, ['camp-1360.webp', 'title-480.webp'])
            await check(browser, 874, 402, 3, ['camp-1360.webp', 'title-480.webp'])
            await check(browser, 390, 844, 3, ['camp-1360.webp', 'title-480.webp'])
            await check(browser, 1920, 1080, 1, ['camp-2048.webp', 'title-760.webp'], 'panel')
            await check(browser, 3440, 1440, 1, ['camp-2048.webp', 'title-760.webp'])
            await check(browser, 568, 320, 2, ['camp.jpg', 'title.png'], 'fallback')
        finally:
            await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
