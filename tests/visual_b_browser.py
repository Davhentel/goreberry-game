"""VIZ-02 visual checks; run with Vite dev and a fresh browser profile."""
import json
import os
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright


URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
OUT = os.getenv("VISUAL_SCREENSHOTS")
SIZE = [(1366, 768), (568, 320)]


def inspect(page, width, height):
    def screenshot(label):
        if OUT:
            page.screenshot(path=str(Path(OUT) / f"viz02-{width}-{label}.png"), animations="disabled")

    def tab(i):
        page.locator("nav button").nth(i).click()
        page.locator(".panel .scroll").wait_for()

    for i in (2, 4, 7):
        icon = page.locator("nav button img").nth(i)
        art = icon.evaluate("""async img => {
          await img.decode();
          let canvas = Object.assign(document.createElement('canvas'), {
            width: img.naturalWidth, height: img.naturalHeight
          });
          let ctx = canvas.getContext('2d');
          ctx.drawImage(img,0,0);
          let values = [...ctx.getImageData(0,0,canvas.width,canvas.height).data];
          let alpha = values.filter((_,n)=>n%4===3);
          return [img.naturalWidth,img.naturalHeight,alpha.filter(a=>a===0).length/alpha.length];
        }""")
        assert min(art[:2]) > 50 and art[2] > 0.17, (width, i, art)
    screenshot("tabs")
    tab(5)
    chests = page.locator(".phase5-panel .gear-grid-small article")
    assert chests.count() == 3
    shapes = chests.locator("svg.gear-chest").evaluate_all(
        "els => els.map(e => Array.from(e.querySelectorAll('path')).map(p=>p.getAttribute('d')).join('|'))"
    )
    assert len(set(shapes)) == 3
    screenshot("closed-chests")
    for i in range(3):
        chest = chests.nth(i)
        chest.get_by_role("button", name="Nyitás").click()
        reveal = page.locator(".gear-reveal")
        reveal.wait_for()
        assert chest.locator(f"svg[data-chest-tier='{i}'][data-chest-open='true']").count() == 1
        assert reveal.locator(f"svg[data-chest-tier='{i}'][data-chest-open='true']").count() == 1
        assert chest.locator("svg.gear-chest").evaluate(
            "e=>Array.from(e.querySelectorAll('path')).map(p=>p.getAttribute('d')).join('|')"
        ) != shapes[i]
        assert reveal.evaluate("e => e === document.activeElement")
        assert reveal.evaluate("""e => {
          const art=e.querySelector('svg.gear-chest').getBoundingClientRect();
          const panel=e.closest('.scroll').getBoundingClientRect();
          return art.top >= panel.top - 2 && art.bottom <= panel.bottom + 2;
        }""")
        screenshot(f"open-chest-{i}")
        reveal.get_by_role("button", name="Elrakás").click()
        assert chest.locator("svg[data-chest-open='false']").count() == 1
    tab(7)
    page.get_by_role("button", name="Evolúciók", exact=True).click()
    emblems = page.locator(".spawn svg.evolution-emblem")
    assert emblems.count() == 15
    paths = emblems.evaluate_all("""els => els.map(e=>[
      Number(e.dataset.evolution), e.querySelector('path:last-child').getAttribute('d')
    ])""")
    assert [item[0] for item in paths] == list(range(101, 116))
    assert len(set(item[1] for item in paths)) == 15
    emblems.first.scroll_into_view_if_needed()
    screenshot("evolutions")
    tab(6)
    cards = page.locator("article.gear-bestiary")
    assert cards.nth(0).locator(".gear-variant-badge").count() == 0
    assert cards.nth(52).locator(".gear-variant-badge").count() == 1
    assert cards.nth(53).locator(".gear-variant-badge").count() == 0
    assert cards.nth(53).locator(".gear-silhouette").count() == 1
    assert cards.nth(52).locator(".gear-portrait").evaluate(
        "e=>e.style.filter"
    ) == "hue-rotate(89deg) saturate(1.6)"
    assert cards.nth(32).locator(".gear-portrait").get_attribute("src").endswith("/bosses/1.png")
    assert cards.nth(33).locator(".gear-portrait").get_attribute("src").endswith("/bosses/2_silhouette.png")
    cards.nth(52).locator(".gear-portrait").scroll_into_view_if_needed()
    screenshot("variant")


with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium")) as browser:
        if OUT:
            Path(OUT).mkdir(parents=True, exist_ok=True)
        for width, height in SIZE:
            page = browser.new_page(
                viewport={"width": width, "height": height}, has_touch=width < 900, is_mobile=width < 900
            )
            journal = [0] * 104
            journal[0] = journal[32] = journal[52] = 1
            payload = json.dumps(
                {"version": 1, "gold": 99999, "gems": 99999, "shards": 99999, "journal": journal}
            )
            page.add_init_script(f"localStorage.setItem('verbogyo', JSON.stringify({payload}));")
            page.goto(URL)
            inspect(page, width, height)
            page.close()
print("VIZ-02 sikeres: 3 kivágott ikon, 3×2 ládakép, 15 embléma, egyező és zárolt portrék.")
