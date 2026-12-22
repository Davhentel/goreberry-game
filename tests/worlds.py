"""Böngészős próba a kampányhoz, a napi és a végtelen módhoz."""

import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright


def run(page):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.set_default_timeout(12000)
    page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))

    def tap(name):
        page.get_by_text(name, exact=True).first.tap()

    def click(selector):
        page.locator(selector).first.tap()

    def save():
        return page.evaluate("navigator.locks.request('verbogyo-save-write', () => JSON.parse(localStorage.verbogyo))")

    def pick():
        # A tap commits the choice immediately, but React may still have the
        # outgoing draft mounted. Track that specific node, not a future draft.
        choices = page.locator(".choices").element_handle()
        assert choices is not None
        page.locator(".choices button").first.tap()
        page.wait_for_function("(old) => !old.isConnected", arg=choices)

    def complete():
        while True:
            page.locator(".choices, .run-summary").first.wait_for()
            if page.locator(".choices").count() == 0:
                assert "GYŐZELEM!" in page.inner_text(".run-summary").upper(), page.inner_text(".run-summary")
                return
            pick()

    def jump(level):
        page.locator("nav button").nth(7).tap()
        page.locator("input[type=number]").fill(str(level))
        tap("Ugrás")

    click(".stage")
    assert page.locator(".atlas button").count() == 20
    for chapter in range(20):
        page.select_option(".chapter select", str(chapter))
        page.wait_for_function(
            "()=>[...document.querySelectorAll('.world-card img')].every(i=>i.complete&&i.naturalWidth)"
        )
        assert page.locator(".levels button").count() == 10
    for w, h in [(568, 320), (320, 568), (812, 375)]:
        page.set_viewport_size(dict(width=w, height=h))
        # WebKit may deliver the viewport event before the new media query
        # and layout are painted. Assert after the actual new viewport.
        page.wait_for_function("([w,h]) => innerWidth === w && innerHeight === h", arg=[w,h])
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
        scroll = page.locator(".scroll")
        fits = scroll.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        if not fits:
            print("World panel geometry:", scroll.evaluate("""e => {
              const root = e.getBoundingClientRect();
              return {client:e.clientWidth, scroll:e.scrollWidth, viewport:innerWidth,
                root:[root.left,root.right], children:[...e.querySelectorAll("*")]
                 .map(x=>{const r=x.getBoundingClientRect();return {
                  tag:x.tagName,cls:typeof x.className==="string"?x.className:"",
                  text:x.textContent?.trim().slice(0,45),left:r.left,right:r.right,width:r.width,
                  client:x.clientWidth,scroll:x.scrollWidth
                 }}).filter(x=>x.right>root.left+e.clientWidth+1 || x.scroll>x.client+2)
                 .sort((a,b)=>b.right-a.right).slice(0,20)}
            }"""), flush=True)
        assert fits, (w,h)
    page.locator("nav button").nth(7).tap()
    for switch in ["Halhatatlanság", "Együtéses ölés"]:
        page.get_by_role("switch", name=switch).tap()
    tap("10×")
    jump(355)
    page.wait_for_selector(".draft")
    assert "35%" in page.inner_text(".draft h2")
    assert save()["journal"][99] == 2
    for _ in range(2):
        assert "GYAKORI" not in page.inner_text(".choices").upper()
        if page.locator(".draft .row button").count():
            click(".draft .row button:last-child")
    pick()
    page.wait_for_selector(".portal")
    assert "Bűnös Kereskedő" in page.inner_text(".portal")
    click(".portal button")
    assert "Új maximális ÉP" in page.inner_text(".run-summary")
    tap("Főmenü")
    jump(9)
    complete()
    assert "Vér-Oltár" in page.inner_text(".portal")
    click(".portal button")
    maximum = page.get_by_text("Új maximális ÉP", exact=False).inner_text().split()[-1]
    tap("Következő szint")
    page.locator(".run-summary").wait_for(state="detached")
    page.wait_for_selector(".boss-intro")
    assert f"/ {maximum} ÉP" in page.inner_text(".health")
    complete()
    tap("Főmenü")
    for level, phases in [(200, 3), (210, 2), (500, 3)]:
        jump(level)
        page.wait_for_selector(".boss-intro")
        assert f"1/{phases}." in page.inner_text(".boss-hp")
        complete()
        tap("Főmenü")
    print("Miniboss, főboss, alku, oltár és szintváltás rendben.")
    previous = save()
    click(".modes .daily")
    for i in range(10):
        complete()
        data = save()
        assert data["records"]["daily"] == i + 1
        assert data["gems"] == previous["gems"] + 2 * (i + 1)
        if i < 9:
            tap("Következő szint")
            # The next room starts only after the asynchronous save/lock check.
            # Do not let complete() inspect the previous room’s summary.
            page.locator(".run-summary").wait_for(state="detached")
    assert "Napi kihívás teljesítve!" in page.inner_text(".run-summary")
    assert data["records"]["dailyDps"] > 0
    tap("Főmenü")
    print("Napi tíz szoba és kétszeres jutalom rendben.")
    click(".modes .endless")
    for wave in range(1, 12):
        page.wait_for_selector(".draft")
        assert save()["records"]["waves"] == wave
        pick()
    click(".hud button")
    assert "Vidám Óvoda Romjai" in page.inner_text(".dialog")
    tap("Mészárszék lezárása")
    page.get_by_role("heading", name="Mészárszék lezárva").wait_for()
    tap("Főmenü")
    page.reload()
    page.wait_for_selector(".modes")
    assert "11 hullám" in page.inner_text(".endless")
    assert "10/10" in page.inner_text(".daily")
    assert save()["records"]["maxDps"] > 0
    assert save()["level"] == previous["level"]
    assert save()["unlocked"] == previous["unlocked"]
    assert not errors, errors[:5]
    print("Végtelen aréna, világváltás és rekordmentés rendben.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        kind = os.getenv("BROWSER", "chromium")
        executable = os.getenv("CHROMIUM_PATH") or shutil.which("chromium")
        options = {"executable_path": executable} if kind == "chromium" and executable else {}
        browser = getattr(pw, kind).launch(**options)
        page = browser.new_page(has_touch=True, viewport=dict(width=568, height=320))
        try:
            run(page)
        except Exception:
            out = Path(os.getenv("SCREENSHOT_DIR", "test-results/e6-worlds"))
            out.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(out / "failure.png"))
            raise
        finally:
            browser.close()
