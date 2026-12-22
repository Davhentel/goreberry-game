"""Trusted button gestures, master mute migration and mobile resume prompt."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
OUT = Path(os.getenv("SCREENSHOT_DIR", "test-results/e5-audio-ui"))
INIT = """(() => {
  const Native = window.AudioContext || window.webkitAudioContext;
  window.e5AudioProof = {created:0, attempts:0, deny:false, accepted:[]};
  window.AudioContext = class extends Native {
    constructor(...args) {
      super(...args);
      window.e5AudioProof.created++;
      window.e5AudioProof.context=this;
    }
    resume() {
      window.e5AudioProof.attempts++;
      if(window.e5AudioProof.deny==='pending') return new Promise(()=>{});
      if(window.e5AudioProof.deny) return Promise.resolve();
      return super.resume();
    }
  };
  if(!localStorage.getItem('verbogyo')) localStorage.setItem('verbogyo',JSON.stringify({
    version:2,gold:5000,settings:{music:20,sound:40}
  }));
})()"""

def run(browser, kind):
    p = browser.new_page(viewport={"width":667,"height":375},has_touch=True)
    p.add_init_script(INIT)
    errors = []
    p.on("pageerror", lambda exc: errors.append(str(exc)))
    p.goto(URL)
    try:
        p.locator(".launch").wait_for()
        p.evaluate("""async () => {
          const base=location.pathname.replace(/\\/?$/,'/');
          const {audioSynth}=await import(base+'src/engine/AudioSynth.ts');
          const store=await import(base+'src/store/gameStore.ts');
          window.e5Audio=audioSynth;
          window.e5Store=store;
          const original=audioSynth.play.bind(audioSynth);
          audioSynth.play=(...args)=>{
            const result=original(...args);
            if(result) window.e5AudioProof.accepted.push(args);
            return result;
          };
        }""")
        assert p.evaluate("e5AudioProof.created") == 0
        assert not p.get_by_role("button",name="Hang folytatása").count()

        def clicks():
            return p.evaluate("e5AudioProof.accepted.filter(x=>x[0]==='click').length")

        def one_click(action):
            before=clicks()
            action()
            p.wait_for_function("n=>e5AudioProof.accepted.filter(x=>x[0]==='click').length===n",arg=before+1)
            p.wait_for_timeout(120)
            assert clicks()==before+1

        settings=p.get_by_role("button",name="Beállítások",exact=True)
        one_click(settings.tap)
        panel=p.get_by_role("dialog",name="BEÁLLÍTÁSOK")
        expect(panel).to_be_visible()
        close=panel.get_by_role("button",name="Bezárás")
        one_click(close.click)
        expect(panel).not_to_be_visible()
        settings.focus()
        one_click(lambda: p.keyboard.press("Enter"))
        expect(panel).to_be_visible()
        close.focus()
        one_click(lambda: p.keyboard.press("Space"))
        expect(panel).not_to_be_visible()
        assert p.evaluate("e5AudioProof.created") == 1
        one_click(settings.tap)
        expect(panel).to_be_visible()
        mute=panel.get_by_role("switch",name="Némítás (Főhangerő)")
        sample=panel.get_by_role("button",name="Próbahang")
        expect(mute).to_have_attribute("aria-checked","false")
        one_click(sample.click)
        assert p.evaluate("e5AudioProof.accepted.filter(x=>x[0]==='click').at(-1)[2]") == 0.45
        mute.click()
        expect(mute).to_have_attribute("aria-checked","true")
        expect(sample).to_be_disabled()
        assert p.evaluate("e5Store.getState().settings.muted") is True
        assert p.evaluate("JSON.parse(localStorage.verbogyo).settings.muted") is True
        assert p.evaluate("e5Audio.play('hit')") is False
        assert p.evaluate("e5Store.getState().settings.music") == 20
        assert p.evaluate("e5Store.getState().settings.sound") == 40
        before=clicks()
        # A disabled control cannot produce an accepted activation sound.
        sample.dispatch_event("click")
        p.wait_for_timeout(100)
        assert clicks()==before
        mute.click()
        expect(mute).to_have_attribute("aria-checked","false")
        expect(sample).to_be_enabled()
        p.get_by_role("button",name="Bezárás").click()
        expect(panel).not_to_be_visible()
        # Simulate the OS suspending the already-unlocked context. A rejected
        # lifecycle retry must not create another context or require a reload.
        p.evaluate("""async () => {
          e5AudioProof.deny='pending';
          await e5AudioProof.context.suspend();
          window.dispatchEvent(new Event('pageshow'));
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        resume=p.get_by_role("button",name="Hang folytatása")
        expect(resume).to_be_visible(timeout=5000)
        assert p.evaluate("e5AudioProof.created") == 1
        assert p.evaluate("e5AudioProof.context.state") != 'running'
        p.evaluate("e5AudioProof.deny=false")
        box=resume.bounding_box()
        assert box["height"]>=44
        p.touchscreen.tap(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
        expect(resume).not_to_be_visible(timeout=5000)
        p.wait_for_function("e5AudioProof.context.state==='running'")
        assert p.evaluate("e5AudioProof.created") == 1
        assert not errors, errors
        print(f"{kind}: mouse/touch/Enter/Space once, mute preserved sliders, disabled quiet, suspended resume PASS")
    except Exception:
        OUT.mkdir(exist_ok=True,parents=True)
        p.screenshot(path=OUT/"failure.png",timeout=2000)
        raise
    finally:
        p.close()

if __name__=="__main__":
    with sync_playwright() as pw:
        kind=os.getenv("BROWSER","chromium")
        options={"executable_path":os.environ["CHROMIUM_PATH"]} if kind=="chromium" and os.getenv("CHROMIUM_PATH") else {}
        browser=getattr(pw,kind).launch(**options)
        try:
            run(browser,kind)
        finally:
            browser.close()
