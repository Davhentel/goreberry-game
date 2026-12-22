"""Responsive artwork, old-format fallback and on-demand hero views (real UI)."""
import asyncio
import os
import re
from pathlib import Path
from urllib.parse import urlparse

from playwright.async_api import async_playwright, expect

URL = os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/')
PORTRAITS = {'1-side.webp', '1-back.webp', '1-action.webp'}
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
    paths = []
    errors = []
    def observe(request):
        parsed = urlparse(request.url)
        seen.add(parsed.path.rsplit('/', 1)[-1])
        paths.append((parsed.path, parsed.query))
    page.on('request', observe)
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
        assert '1-front.webp' in seen and not seen.intersection(PORTRAITS), seen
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
            await page.wait_for_function('''() => ['1-side.webp','1-back.webp','1-action.webp'].every(
              n => performance.getEntriesByType('resource').some(r => new URL(r.name).pathname.endsWith(n)))''')
            assert PORTRAITS.issubset(seen), seen
        if action == 'panel':
            await page.wait_for_function('''() => {
              const thumbs = [...document.querySelectorAll('.lineup button img')];
              const spot = document.querySelector('.spotlight-art img');
              const bg = document.querySelector('[data-menu-art=camp]');
              return thumbs.length === 9 && thumbs.every(img => img.complete && img.naturalWidth > 0)
                && spot?.complete && spot.naturalWidth > 0 && spot.currentSrc === bg?.currentSrc;
            }''')
            # Cold character panel may load the selected hero's full-res poses,
            # but all nine selection-grid images must be compact thumbnails.
            thumbnails = {p for p, q in paths if '/characters/thumbs/' in p and q.startswith('v=')}
            assert len(thumbnails) == 9, thumbnails
            assert all(p.endswith('.webp') for p in thumbnails), thumbnails
            assert 'camp.jpg' not in seen, seen
            for i in range(2, 10):
                assert f'{i}-front.webp' not in seen and f'{i}-front.png' not in seen, seen
            await page.get_by_role('button', name='Jobbra forgatás').click()
            await expect(page.locator('.carousel img')).to_have_attribute('src', re.compile(r'/assets/characters/1-side\.webp\?v=[0-9a-f]{12}$'))
            await page.wait_for_function('''() => {
                const img=document.querySelector('.carousel img'); return img?.complete && img.naturalWidth > 0;
            }''')
        assert not errors, errors
        print(f'{width}×{height} @{dpr}x {action}: {actual} — PASS', flush=True)
    except Exception:
        path = Path(os.getenv('SCREENSHOT_DIR','test-results/menu-art')) / f'{width}-{action}.png'
        path.parent.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=path)
        raise
    finally:
        await ctx.close()


async def main():
    async with async_playwright() as pw:
        kind = os.getenv('BROWSER', 'chromium')
        browser = await getattr(pw, kind).launch(executable_path=os.getenv('CHROMIUM_PATH') if kind == 'chromium' else None)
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
