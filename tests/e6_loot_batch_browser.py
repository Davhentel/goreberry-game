"""One actual Room frame's kill rewards, two-copy persistence and pause flush."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


if __name__ == "__main__":
    kind = os.getenv("BROWSER", "chromium")
    options = {"executable_path": os.environ["CHROMIUM_PATH"]} if kind == "chromium" and os.getenv("CHROMIUM_PATH") else {}
    with sync_playwright() as pw:
        browser = getattr(pw, kind).launch(**options)
        page = browser.new_page(viewport={"width": 667, "height": 375}, has_touch=True)
        try:
            page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
            result = page.evaluate("""async () => {
              const base = location.pathname.replace(/\\/?$/, '/');
              const store = await import(base + 'src/store/gameStore.ts');
              const { Room } = await import(base + 'src/engine/Room.ts');
              const { SkillSystem } = await import(base + 'src/engine/SkillSystem.ts');
              const { lootTier } = await import(base + 'src/engine/Phase5Combat.ts');
              const { enemies } = await import(base + 'src/data/enemies.ts');
              await store.update(s => {
                s.unlocked = 500; s.level = 500;
                s.settings.music = s.settings.sound = 0;
              });
              const profile = store.getState().profile;
              const canvas = document.createElement('canvas');
              canvas.style.cssText = 'width:667px;height:375px';
              document.body.appendChild(canvas);
              let screen, atPause;
              const room = new Room(canvas, () => ({god:false,kill:false,speed:1}),
                () => {}, s => {
                  screen = s;
                  if (s === 'pause') atPause = JSON.parse(localStorage.verbogyo).rev;
                }, new SkillSystem(Math.random, profile),
                {profileId:profile, mode:'campaign',level:500,trial:{day:1,world:0,mutator:0}});
              room.loop.stop();
              const start = store.getState();
              const foe = room.foes[0];
              const journalBefore = start.journal[foe.id];
              const count = s => s.quantities.reduce((n,k) => n+k,0);
              const original = Storage.prototype.setItem;
              let writes=0;
              Storage.prototype.setItem = function(key, value) {
                if (key === 'verbogyo' || key === 'verbogyo_save_guard') writes++;
                return original.call(this,key,value);
              };
              try {
                const rank = enemies[foe.id].rank;
                Math.random = () => 0;
                if (lootTier(start.talents[8],room.room.ultimate,rank)<0) throw Error('required loot fixture');
                for(let i=0;i<100;i++) room.awardKill(foe);
                room.pause();
                await room.flushCombatLoot();
                await Promise.resolve();
                const actual = JSON.parse(localStorage.verbogyo);
                const result = {
                  journal:actual.journal[foe.id]-journalBefore,
                  drops:room.drops.length,
                  qty:count(actual)-count(start),
                  rev:actual.rev-start.rev,
                  sameCopies:localStorage.verbogyo===localStorage.verbogyo_save_guard,
                  writes, screen, pauseRev:atPause-start.rev,
                };
                return result;
              } finally {
                Storage.prototype.setItem = original;
                room.destroy();
                canvas.remove();
              }
            }""")
            assert result == {
                "journal": 100, "drops": 100, "qty": 100, "rev": 1,
                "sameCopies": True, "writes": 2, "screen": "pause", "pauseRev": 1,
            }, result
            print(f"{kind}: 100 ölés, 100 valódi tárgy, 1 revízió / 2 setItem; szünet előtt tartósan mentve.")
        except Exception:
            out = Path(os.getenv("SCREENSHOT_DIR", "test-results/e6-loot-batch"))
            out.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(out / "failure.png"), timeout=3000)
            raise
        finally:
            browser.close()
