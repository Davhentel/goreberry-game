"""A végső hang- és harci szakasz próbája a telepíthető csomagon."""
import os
import shutil
from playwright.sync_api import sync_playwright


def run(browser):
    page = browser.new_page(has_touch=True, is_mobile=True, viewport={"width": 568, "height": 320})
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
    page.add_init_script("""(() => {
      const Context = window.AudioContext;
      window.soundProof = {created:0, voices:0, frequencies:[]};
      window.AudioContext = class extends Context {
        constructor(...args) { super(...args); window.soundProof.created++; window.currentAudio = this; }
        createOscillator() {
          const voice = super.createOscillator(), put = voice.frequency.setValueAtTime.bind(voice.frequency);
          voice.frequency.setValueAtTime = (frequency, t) => {
            window.soundProof.frequencies.push(frequency);
            return put(frequency, t);
          };
          const start = voice.start.bind(voice);
          voice.start = (...args) => { window.soundProof.voices++; return start(...args); };
          return voice;
        }
      };
    })()""")
    page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
    # Chrome enforces a genuine trusted gesture; the oscillator uses the browser Web Audio implementation.
    assert page.evaluate("window.soundProof.created") == 0
    page.get_by_role("button", name="Beállítások").first.tap()
    page.wait_for_function("window.currentAudio?.state === 'running' && window.soundProof.voices > 0")
    count = page.evaluate("window.soundProof.voices")
    page.wait_for_function("(count) => window.soundProof.voices > count", arg=count)
    page.get_by_role("button", name="Bezárás").tap()
    page.locator("nav button").nth(7).tap()
    for name in ['Halhatatlanság', 'Együtéses ölés']:
        page.get_by_role("switch", name=name).tap()
    page.get_by_text("10×", exact=True).tap()
    page.get_by_role("button", name="Bezárás").tap()

    page.locator(".launch").tap()
    complete(page)
    summary = page.locator(".run-summary")
    summary.wait_for()
    assert summary.get_by_text("Győzelem!", exact=True).count()
    assert summary.get_by_text("Rozsdás Hentesbárd", exact=True).count()
    assert summary.locator("[data-category=weapon]").count()
    assert summary.get_by_text("Kifolyt vér", exact=True).count()
    # E4 wraps the price label to prevent splitting the currency name on phones.
    # Read the complete currency row rather than the label-only child.
    gems = summary.locator(".gear-currency").filter(has_text="Vérgyémánt")
    assert gems.count() == 1
    for w,h in [(568,320), (844,390), (390,844), (1366,768)]:
        page.set_viewport_size({"width":w,"height":h})
        assert summary.evaluate("e => e.scrollWidth <= e.clientWidth+1")
        for label in ["Újra", "Főmenü"]:
            assert summary.get_by_role("button", name=label).bounding_box()["height"] >= 40
    summary.get_by_role("button", name="Következő szint").tap()
    # Campaign launch now waits for the cross-tab save lock; do not read the old summary.
    summary.wait_for(state="detached")
    complete(page)
    assert gems.count() == 1
    assert int(gems.inner_text().split()[0]) >= 2
    summary.get_by_role("button", name="Újra").tap()
    summary.wait_for(state="detached")
    complete(page)
    summary.get_by_role("button", name="Főmenü").tap()
    # Real-time speed for the pause interaction: at 10× a whole wave may end
    # between the touch-down and synthesized click, replacing the HUD with a draft.
    page.locator("nav button").nth(7).tap()
    page.get_by_text("1×", exact=True).tap()
    page.get_by_role("button", name="Bezárás").tap()
    page.locator(".modes .endless").tap()
    page.locator(".draft").wait_for()
    page.locator(".choices button").first.tap()
    # Verify an actual kill (and therefore weapon damage) before closing the run.
    page.wait_for_function("""() => {
      const counter = document.querySelector(".hud .counter");
      return counter && Array.from(counter.childNodes).some(\n        node => node.nodeType === Node.TEXT_NODE && Number(node.textContent.trim()) > 0\n      );
    }""")
    page.get_by_role("button", name="Szünet / Kezelőpult").tap()
    pause = page.get_by_role("dialog", name="Szünet", exact=True)
    pause.wait_for()
    pause.get_by_role("button", name="Mészárszék lezárása").tap()
    summary.get_by_text("Mészárszék lezárva", exact=True).wait_for()
    assert summary.locator("[data-category=weapon]").count()
    summary.get_by_role("button", name="Főmenü").tap()
    # No movement or aiming in two-stick mode: test the actual low-health and defeat path.
    page.locator("nav button").nth(7).tap()
    page.get_by_role("switch", name="Halhatatlanság").tap()
    page.get_by_text("1×", exact=True).tap()
    page.get_by_role("button", name="Bezárás").tap()
    page.get_by_role("button", name="Beállítások").first.tap()
    page.get_by_text("Cuki", exact=True).tap()
    page.get_by_text("Kétkaros", exact=True).tap()
    page.get_by_role("button", name="Bezárás").tap()
    page.locator(".launch").tap()
    page.locator(".vignette-gentle").wait_for(timeout=25000)
    summary.get_by_role("heading", name="Elvéreztél!").wait_for(timeout=25000)
    assert summary.get_by_text("nem okoztál sebzést", exact=False).count()
    summary.get_by_role("button", name="Főmenü").tap()
    assert not errors, errors[:8]
    print("Web Audio, győzelem, továbbvitt és új futam, végtelen lezárás, valamint a jelentés négy méreten: rendben.")


def complete(page):
    while True:
        page.locator(".choices, .run-summary").first.wait_for()
        if page.locator(".run-summary").count():
            return
        page.locator(".choices button").first.tap()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
        run(browser)
        browser.close()
