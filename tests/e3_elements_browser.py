"""Az elemi DoT teljes útja a valódi Room.hit és RunStats használatával."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


def run(browser):
    page = browser.new_page(viewport={"width": 1024, "height": 650})
    page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
    try:
        result = page.evaluate("""async () => {
          const base = location.pathname.replace(/\\/?$/, '/');
          const { Room } = await import(base + 'src/engine/Room.ts');
          const { SkillSystem } = await import(base + 'src/engine/SkillSystem.ts');
          const { createFoe } = await import(base + 'src/engine/Enemies.ts');
          const { heroes } = await import(base + 'src/data/characters.ts');
          const store = await import(base + 'src/store/gameStore.ts');
          const canvas = document.createElement('canvas');
          canvas.style.cssText = 'width:1000px;height:640px';
          document.body.appendChild(canvas);
          const expect = (ok, message) => { if (!ok) throw new Error(message); };
          const create = (heroId, attack, sets, ids = []) => {
            const profileId = store.getState().profile;
            const skills = new SkillSystem(Math.random, profileId);
            for (const id of ids) skills.grant(id);
            const r = new Room(canvas, () => ({ god: false, kill: false, speed: 1 }),
              () => {}, () => {}, skills,
              { profileId, level:1, mode:'campaign', trial:{ day:1, world:0, mutator:0 } });
            r.loop.stop();
            r.foes.length = 0;
            const foe = createFoe(0, 0, { x:r.player.x + 100, y:r.player.y }, r.room, 1, false);
            Object.assign(foe, { hp:100000, max:100000, shield:0, acid:0, affix:-1 });
            r.foes.push(foe);
            Object.assign(r.hero, { attack, power:heroes[heroId].power, skill:heroes[heroId].skill, crit:0, leech:0 });
            Object.assign(r.gear.loadout, { effects:{}, sets, curses:[], journalBonus:[] });
            return { r, foe };
          };
          const innate = (id, sets) => {
            const {r, foe} = create(id, 400, sets);
            if (id === 0) {
              for (let i=0; i<4; i++) r.powers.fire(0, 1, foe);
              const b = r.pools.PlayerProjectiles.entries[3];
              expect(b.kind === 'muffin', 'Hiányzó napalmlövedék.');
              r.powers.impact(b, foe);
            }
            const before = r.stats.total;
            for (let i=0; i<(id === 0 ? 120 : 720); i++) r.powers.advance(1/60, r.hud.hp, r.hud.max);
            const dealt = r.stats.total - before;
            expect(dealt > 0 && r.stats.sources.has(r.hero.skill), 'Hiányzó hősképesség DoT naplósor.');
            r.destroy();
            return dealt;
          };
          const poison = innate(2, []), fire = innate(0, []);
          expect(innate(2,[0,2]) === poison*1.35, 'Csabi toteme nem kapja meg a méregbónuszt.');
          expect(innate(0,[0,0,0,2]) === fire*1.3, 'Piroska égése nem kapja meg a tűzbónuszt.');
          const mix = (sets, fusion, hp=100000, shield=0) => {
            const f = create(0,100,sets,[10,10,12,43,...(fusion ? [85] : [])]);
            Object.assign(f.foe, { burn:2, poison:3, bleeding:3, damageTick:0.5, hp, max:100000, shield });
            f.r.hud.hp = 20;
            f.r.hero.leech = 50;
            const calls = {};
            for (const [object, method] of [[f.r.gear,'onHit'],[f.r.gear,'onKill'],[f.r.powers,'death'],[f.r.combat,'death'],[f.r.combat,'drain'],[f.r,'healFromDamage']]) {
              const original = object[method].bind(object);
              object[method] = (...args) => { calls[method]=(calls[method]||0)+1; return original(...args); };
            }
            f.r.combat.advance(0.5,false,false);
            return {...f,calls, sources:Object.fromEntries(f.r.stats.sources)};
          };
          const normal = mix([],false);
          expect(normal.r.stats.total===68 && normal.sources['Szikra-Lövedék']===30 &&
            normal.sources['Puki-Méreg']===20 && normal.sources['Vérző Sebek']===18,
            'A három elemi sebzéssor vagy az összesített sebzés hibás.');
          normal.r.destroy();
          const fusion = mix([0,2],true);
          expect(fusion.r.stats.total===92 && fusion.sources['Szikra-Lövedék']===39 &&
            fusion.sources['Puki-Méreg']===35 && fusion.sources['Vérző Sebek']===18,
            'Dupla Elemi Fúzió + Pestisdoktor együtt hibásan szorzódik.');
          expect(fusion.calls.onHit===1 && fusion.calls.drain===1 && fusion.calls.healFromDamage===1,
            'Az egyetlen DoT tick többször indította a sebzés- vagy gyógyuláshatást.');
          fusion.r.destroy();
          const blocked = mix([0,2],true,100000,200);
          expect(blocked.foe.shield===108 && blocked.r.stats.total===0 && blocked.r.hud.hp===20 &&
            Object.keys(blocked.calls).length===0, 'A pajzs mögé kerülő, elnyelt sebzés rossz helyre könyvelődött.');
          blocked.r.destroy();
          const partial = mix([0,2],true,100000,40);
          expect(partial.foe.shield===0 && partial.foe.hp===99948 && partial.r.stats.total===52 &&
            Object.values(partial.sources).reduce((a,b)=>a+b,0)===52 && partial.r.hud.hp===46 &&
            partial.calls.onHit===1 && partial.calls.drain===1,
            'Az elnyelés, a napló vagy az életelszívás nem a tényleges sebzésből számolódott.');
          partial.r.destroy();
          const lethal = mix([0,2],true,2);
          expect(lethal.foe.hp===0 && lethal.r.stats.total===2 && lethal.r.stats.kills===1 &&
            lethal.r.stats.combo===1 && lethal.r.hud.hp===21 && lethal.calls.onKill===1 &&
            lethal.calls.death===2 && lethal.calls.onHit===1 && lethal.calls.drain===1 &&
            lethal.calls.healFromDamage===1,'Végzetes kombinált tick: többszörös ölés vagy gyógyulás.');
          await store.flushSaves();
          lethal.r.destroy();
          return true;
        }""")
        assert result
    except Exception:
        out = Path(os.getenv("SCREENSHOT_DIR", "test-results/e3-elements"))
        out.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(out / "failure.png"))
        raise
    finally:
        page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        choice = os.getenv("BROWSER", "chromium")
        options = {}
        if choice == "chromium" and os.getenv("CHROMIUM_PATH"):
            options["executable_path"] = os.environ["CHROMIUM_PATH"]
        browser = getattr(pw, choice).launch(**options)
        try:
            run(browser)
            print(f"E3 elemi regresszió ({choice}): hősképességek, külön DPS-sorok, pajzs, kerekítés, életelszívás és ölés rendben.")
        finally:
            browser.close()
