"""Actual WebP loading + versioned PNG fallbacks for UI and Canvas (both engines)."""
import os
import re
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

URL = os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/')
OUT = Path(os.getenv('SCREENSHOT_DIR', 'test-results/e6-assets'))
OPTIMIZED = re.compile(r'/assets/(?:characters|weapons|armors|biomes)/.+\.webp(?:\?.*)?$')
VERSION = re.compile(r'^v=[0-9a-f]{12}$')


def check(browser, fallback):
    page = browser.new_page(viewport={'width': 667, 'height': 375}, has_touch=True, device_scale_factor=2)
    page.set_default_timeout(15000)
    errors = []
    paths = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: paths.append(urlparse(request.url)))
    if fallback:
        page.route(OPTIMIZED, lambda route: route.abort())
    ext = 'png' if fallback else 'webp'

    def loaded(selector):
        page.wait_for_function('''([selector, extension]) => {
          const images = [...document.querySelectorAll(selector)];
          return images.length > 0 && images.every(img => img.complete && img.naturalWidth > 0
              && new URL(img.currentSrc).pathname.endsWith('.'+extension));
        }''', arg=[selector, ext])
        urls = page.locator(selector).evaluate_all('imgs=>imgs.map(img=>img.currentSrc)')
        assert all(VERSION.fullmatch(urlparse(url).query) for url in urls), urls
        return urls

    try:
        page.goto(URL, wait_until='domcontentloaded')
        loaded('.camp .hero img')
        page.locator('nav button').nth(1).click()
        urls = loaded('.lineup button img')
        assert len(urls) == 9, urls
        assert {urlparse(url).path.rsplit('/',1)[-1] for url in urls} == {f'{i}.{ext}' for i in range(1,10)}, urls
        loaded('.carousel img')
        page.get_by_role('button', name='Jobbra forgatás').click()
        urls = loaded('.carousel img')
        assert urlparse(urls[0]).path.endswith(f'/1-side.{ext}'), urls
        page.locator('nav button').nth(2).click()
        icon = page.locator('.item-icon').first
        icon.scroll_into_view_if_needed()
        page.wait_for_function("""ext => {
          const img = document.querySelector('.item-icon');
          return img?.complete && img.naturalWidth > 0 && new URL(img.currentSrc).pathname.endsWith('.'+ext);
        }""", arg=ext)
        src = urlparse(icon.evaluate('img=>img.currentSrc'))
        assert src.path.endswith('.'+ext) and VERSION.fullmatch(src.query), src
        page.locator('nav button').nth(0).click()
        # Open the actual chapter-selection panel.
        page.locator(".camp .stage").click()
        loaded('.world-card img:first-child')
        # Canvas uses the same full-res URLs; don't accidentally hand thumbnails
        # to combat. Special action-combat PNGs stay byte-unchanged.
        combat = page.evaluate('''async () => {
          const base = location.pathname.replace(/\\/?$/,'/');
          const {loadHero} = await import(base+'src/graphics/SpriteRenderer.ts');
          const images = [...loadHero(0), ...loadHero(5)];
          const until = performance.now() + 12000;
          while (!images.every(img=>img.naturalWidth>0) && performance.now()<until)
            await new Promise(resolve=>setTimeout(resolve,30));
          return images.map(img=>[img.src,img.naturalWidth,img.naturalHeight]);
        }''')
        assert all(w > 0 and h > 0 for _,w,h in combat), combat
        assert all(max(w,h) > 160 for _,w,h in combat), combat
        for i, (url, _, _) in enumerate(combat):
            src = urlparse(url)
            if i == 7:
                assert src.path.endswith('/6-action-combat.png') and not src.query, src
            else:
                assert src.path.endswith('.'+ext) and VERSION.fullmatch(src.query), src
        assert not errors, errors
        if not fallback:
            assert not any('/characters/thumbs/' in p.path and p.path.endswith('.png') for p in paths), paths
        print(f'{ext} UI + Canvas: PASS')
    except Exception:
        OUT.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=OUT/f'failure-{ext}.png',timeout=3000)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        kind = os.getenv('BROWSER', 'chromium')
        options = {'executable_path':os.getenv('CHROMIUM_PATH')} if kind == 'chromium' and os.getenv('CHROMIUM_PATH') else {}
        browser = getattr(pw,kind).launch(**options)
        try:
            for fallback in (False, True):
                check(browser, fallback)
        finally:
            browser.close()
