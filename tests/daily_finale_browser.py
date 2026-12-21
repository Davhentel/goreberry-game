"""GA-04: actual Room finish/trade and main-menu local-day rollover in an isolated profile."""
from datetime import date, datetime
import json
import os
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright, expect


def check(browser, url):
    page = browser.new_page(viewport={"width": 667, "height": 375}, has_touch=True,
                            timezone_id="Pacific/Auckland")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    tz = ZoneInfo("Pacific/Auckland")
    # Midnight here is 11:00 UTC, exercising local calendar days rather than UTC.
    first_day = date(2026, 12, 21)
    day = (first_day - date(1970, 1, 1)).days
    before = datetime(2026, 12, 21, 23, 59, 59, tzinfo=tz)
    after = datetime(2026, 12, 22, 0, 0, 1, tzinfo=tz)
    page.clock.set_fixed_time(before)
    seed = {"version": 2, "gold": 5000, "gems": 15, "shards": 20,
            "records": {"day": day, "daily": 7, "dailyDps": 100},
            "settings": {"sound": 0, "music": 0}}
    page.add_init_script("if (!localStorage.getItem('verbogyo')) localStorage.setItem('verbogyo', "
                         + json.dumps(json.dumps(seed)) + ")")
    try:
        page.goto(url)
        progress = page.locator(".modes .daily small")
        expect(progress).to_have_text("7/10 • Dupla Vérgyémánt")
        for event in ("focus", "visibilitychange", None):
            # Reset the simulated clock between independently exercised rollover paths.
            page.clock.set_fixed_time(before)
            expect(progress).to_have_text("7/10 • Dupla Vérgyémánt")
            page.clock.set_fixed_time(after)
            if event:
                target = "window" if event == "focus" else "document"
                page.evaluate(f"{target}.dispatchEvent(new Event('{event}'))")
            expect(progress).to_have_text("0/10 • Dupla Vérgyémánt", timeout=3000)
        assert page.evaluate("JSON.parse(localStorage.verbogyo).records.daily") == 7

        result = page.evaluate("""async () => {
          const base = location.pathname.replace(/\\/?$/, '/');
          const { Room } = await import(base + 'src/engine/Room.ts');
          const { SkillSystem } = await import(base + 'src/engine/SkillSystem.ts');
          const { daily } = await import(base + 'src/data/biomes20.ts');
          const { update, getState } = await import(base + 'src/store/gameStore.ts');
          const today = daily();
          const expect = (q, message) => { if (!q) throw new Error(message); };
          const create = (mode, level, trial = today) => {
            const canvas = document.createElement('canvas');
            canvas.style.cssText = 'width:640px;height:360px';
            document.body.appendChild(canvas);
            const profileId = getState().profile;
            const room = new Room(canvas, () => ({god:false,kill:false,speed:1}),
              () => {}, () => {}, new SkillSystem(Math.random,profileId), {profileId,mode, level, trial});
            room.loop.stop();
            return room;
          };
          let count = 0;
          for (const [mode, level] of [['campaign',500],['daily',today.world * 10 + 10]]) {
            const room = create(mode, level);
            expect(room.unhurt && room.room.boss && !room.continues, 'Nem megfelelő finálé-fixture.');
            const originalMax = room.hud.max, originalFactor = room.skills.hpFactor;
            await room.finish(true);
            expect(!room.offer, mode + ': A finálé után alku jelent meg.');
            // Guard the action as well: even a stale/injected offer cannot be purchased.
            room.offer = room.skills.offer(3,4);
            expect(room.offer, 'A próbához nem sikerült ajánlatot létrehozni.');
            room.trade();
            expect(room.hud.max === originalMax && room.skills.hpFactor === originalFactor &&
              !room.traded, mode + ': Nem folytatható futamban is lehet alkudozni.');
            room.destroy(); room.canvas.remove();
            count++;
          }
          for (const [mode, level] of [['campaign',490],['daily',today.world*10 + 5],
            ['daily',today.world*10 + 9]]) {
            const room = create(mode, level);
            expect(room.continues, 'A futamnak folytathatónak kell maradnia.');
            await room.finish(true);
            expect(room.offer, mode + ': Az előzőleg működő alku eltűnt.');
            const originalFactor = room.skills.hpFactor;
            room.trade();
            expect(room.traded && room.skills.hpFactor === originalFactor * 0.75,
              'A folytatható futam alkuja nem működik.');
            room.destroy(); room.canvas.remove();
            count++;
          }
          const ended = create('endless',1);
          await ended.finish(false,true);
          expect(!ended.offer, 'Végtelen lezárás után alku jelent meg.');
          ended.destroy(); ended.canvas.remove();
          // A korábbi napi futam késői mentése nem nullázhatja az új nap rekordját.
          await update(s => { s.records.day=today.day; s.records.daily=3; s.records.dailyDps=123; });
          const previous = create('daily', today.world * 10 + 10, {...today, day:today.day-1});
          await previous.finish(true);
          previous.destroy(); previous.canvas.remove();
          const saved = getState().records;
          expect(saved.day===today.day && saved.daily===3 && saved.dailyDps===123,
            'Egy tegnapi futam visszaírta a mai napi rekordot.');
          return count;
        }""")
        assert result == 5, result
        assert not errors, errors
        print("GA-04: helyi éjfél automatikusan (fókusz, láthatóság, időzítő); két finálé, három folytatható alku és régi napi rekord védelme rendben.")
    finally:
        page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            check(browser, os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
        finally:
            browser.close()
