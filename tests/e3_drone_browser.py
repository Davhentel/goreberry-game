"""Verify the actual Room damage ledger for evolution-only drone projectiles."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    kind = os.getenv("BROWSER", "chromium")
    options = {"executable_path": os.environ["CHROMIUM_PATH"]} if kind == "chromium" and os.getenv("CHROMIUM_PATH") else {}
    browser = getattr(pw, kind).launch(**options)
    page = browser.new_page(viewport={"width": 667, "height": 375}, has_touch=True)
    page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
    try:
        result = page.evaluate("""async () => {
          const base = location.pathname.replace(/\\/?$/, '/');
          const { Room } = await import(base + 'src/engine/Room.ts');
          const { SkillSystem } = await import(base + 'src/engine/SkillSystem.ts');
          const { createFoe } = await import(base + 'src/engine/Enemies.ts');
          const store = await import(base + 'src/store/gameStore.ts');
          const canvas = document.createElement('canvas');
          canvas.style.cssText = 'width:660px;height:370px';
          document.body.appendChild(canvas);
          const profileId = store.getState().profile;
          const skills = new SkillSystem(() => 0.1, profileId);
          skills.grant(110);
          const room = new Room(canvas, () => ({god:false,kill:false,speed:1}), () => {}, () => {},
             skills, {profileId,level:1,mode:'campaign',trial:{day:1,world:0,mutator:0}});
          room.loop.stop();
          try {
            room.foes.length = 0;
            const add = dx => {
              const foe = createFoe(0, room.foes.length, {x:room.player.x+dx,y:room.player.y+20}, room.room, 1, false);
              foe.hp=foe.max=100000;
              room.foes.push(foe);
              return foe;
            };
            const [a,b] = [add(130),add(180)];
            room.combat.advance(1/60,false,false);
            const shot = room.pools.PlayerProjectiles.entries[0];
            if(!room.pools.PlayerProjectiles.count || shot.sourceKey !== 'drones' || shot.behavior !== 'spider') throw Error('drón lövedék hiányzik');
            room.combat.impact(shot,a);
            const damage=200000-a.hp-b.hp;
            const name='PLÜSS-DRÓN RAJ';
            const stats=room.stats;
            return {damage, total:stats.total, sources:[...stats.sources], category:stats.categories.get(name), neighbour:b.hp<100000};
          } finally { room.destroy(); canvas.remove(); }
        }""")
        assert result["damage"] > 0 and result["neighbour"], result
        assert result["damage"] == result["total"], result
        assert result["sources"] == [["PLÜSS-DRÓN RAJ", result["total"]]], result
        assert result["category"] == "evolution", result
        print(f"{kind}: a drón közvetlen és területi sebzése egyaránt a saját evolúciós sorában szerepel: {result}")
    except Exception:
        out = Path(os.getenv("SCREENSHOT_DIR", "test-results/e3-drone"))
        out.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=out / "failure.png", timeout=2000)
        raise
    finally:
        browser.close()
