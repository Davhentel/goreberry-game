"""GA-03: the visible shop blocks capped exchanges; stale clicks cannot lose currency."""
import json
import os
import re
import shutil
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

URL = os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/')
OUT = Path(os.getenv('SCREENSHOT_DIR', 'test-results/currency-exchange'))
CAP = 1_000_000_000
LABELS = ['5 Vérgyémánt → 500 Aranyfog', '10 Lélekszilánk → 1 Vérgyémánt']
BLOCKER = 'A célvaluta elérte a plafont'


def setup(browser, gold, gems, shards):
    ctx = browser.new_context(viewport={'width': 568, 'height': 320}, has_touch=True)
    errors = []
    ctx.on('page', lambda p: p.on('pageerror', lambda e: errors.append(str(e))))
    seed = json.dumps({'version': 2, 'gold': gold, 'gems': gems, 'shards': shards})
    ctx.add_init_script(f"""if (window === window.top && location.origin !== 'null' &&
        !localStorage.getItem('verbogyo')) {{
        localStorage.setItem('verbogyo', {json.dumps(seed)});
    }}""")
    return ctx, errors


def shop(ctx, stale=False):
    page = ctx.new_page()
    if stale:
        # Install before the game's storage subscription, for a deterministic stale UI.
        page.add_init_script("window.addEventListener('storage', e => e.stopImmediatePropagation(), true)")
    page.goto(URL)
    page.locator('nav button').nth(5).click()
    page.get_by_role('heading', name='Valutaváltó').wait_for()
    shop_panel = page.locator('.gear-toolbar').filter(has_text='Valutaváltó')
    shop_panel.scroll_into_view_if_needed()
    buttons = [shop_panel.get_by_role('button', name=label, exact=True) for label in LABELS]
    return page, shop_panel, buttons


def balances(page):
    s = page.evaluate("JSON.parse(localStorage.getItem('verbogyo'))")
    return s['gold'], s['gems'], s['shards']


def capped(panel, button):
    # E2 disables the button immediately while the lock is pending. Wait for
    # the actual cap explanation too, not merely the temporary disabled state.
    expect(button).to_have_attribute('aria-describedby', re.compile(r'^exchange-blocker-\d+$'))
    expect(button).to_be_disabled()
    description = button.get_attribute('aria-describedby')
    assert description
    expect(panel.locator('#' + description)).to_have_text(BLOCKER)
    expect(panel.locator('#' + description)).to_be_visible()


def evidence(ctx, name):
    OUT.mkdir(parents=True, exist_ok=True)
    for index, page in enumerate(ctx.pages):
        page.screenshot(path=str(OUT / f'{name}-{index}.png'), animations='disabled')


def already_capped(browser):
    for gold in [CAP, CAP - 499]:
        ctx, errors = setup(browser, gold, CAP, 20)
        try:
            page, panel, buttons = shop(ctx)
            for button in buttons:
                capped(panel, button)
            assert balances(page) == (gold, CAP, 20)
            assert panel.evaluate('e => e.scrollWidth <= e.clientWidth + 1')
            assert not errors, errors
        except Exception:
            evidence(ctx, 'capped')
            raise
        finally:
            ctx.close()


def stale_exact_fit(browser):
    for kind, (gold, gems, shards), expected in [
        (0, (CAP - 500, 20, 20), (CAP, 15, 20)),
        (1, (500, CAP - 1, 20), (500, CAP, 10)),
    ]:
        ctx, errors = setup(browser, gold, gems, shards)
        try:
            a, panel_a, buttons_a = shop(ctx)
            b, panel_b, buttons_b = shop(ctx, stale=True)
            expect(buttons_a[kind]).to_be_enabled()
            expect(buttons_b[kind]).to_be_enabled()
            # Reproduce a stale UI deliberately, not simply the ordinary disabled state.
            buttons_a[kind].click()
            capped(panel_a, buttons_a[kind])
            expect(buttons_b[kind]).to_be_enabled()
            assert balances(a) == expected
            buttons_b[kind].click()
            capped(panel_b, buttons_b[kind])
            expect(panel_b.get_by_role('status')).to_have_text(BLOCKER)
            assert balances(a) == expected
            assert balances(b) == expected
            a.reload()
            assert balances(a) == expected
            assert not errors, errors
        except Exception:
            evidence(ctx, 'stale-' + str(kind))
            raise
        finally:
            ctx.close()


with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium')) as browser:
        already_capped(browser)
        stale_exact_fit(browser)
print('GA-03: plafon, részleges jóváírás, pontos illeszkedés és elavult kétlapos valutaváltás rendben.')
