"""Exact-engine projectile ordering and self-detonation checks (run with Vite dev)."""

import os
from playwright.sync_api import sync_playwright


if __name__ == "__main__":
    with sync_playwright() as pw:
        kind = os.getenv("BROWSER", "chromium")
        options = {"executable_path": os.getenv("CHROMIUM_PATH")} if kind == "chromium" and os.getenv("CHROMIUM_PATH") else {}
        browser = getattr(pw, kind).launch(**options)
        page = browser.new_page(viewport={"width": 1024, "height": 650})
        page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
        result = page.evaluate(
            """async () => {
            const base = location.pathname.replace(/\\/?$/, '/');
            const { Room } = await import(base + 'src/engine/Room.ts');
            const { SkillSystem } = await import(base + 'src/engine/SkillSystem.ts');
            const { createFoe } = await import(base + 'src/engine/Enemies.ts');
            const { enemies } = await import(base + 'src/data/enemies.ts');
            const { sets6 } = await import(base + 'src/data/sets6.ts');
            const { itemData } = await import(base + 'src/catalog.ts');
            const store = await import(base + 'src/store/gameStore.ts');
            const canvas = document.createElement('canvas');
            canvas.style.cssText = 'width:1000px;height:640px';
            document.body.appendChild(canvas);
            const cheats = { god: false, kill: false, speed: 1 };
            const rng = Math.random;
            const expect = (ok, message) => { if (!ok) throw new Error(message); };
            const create = () => {
              const profileId = store.getState().profile;
              const room = new Room(canvas, () => cheats, () => {}, () => {},
                new SkillSystem(Math.random, profileId), { profileId, level: 1, mode: 'campaign', trial: { day: 1, world: 0, mutator: 0 } });
              room.loop.stop();
              room.cooldown = 1000;
              room.arena.clock = 1000;
              room.gear.loadout.effects.guard = 0;
              room.hero.evasion = 0;
              return room;
            };
            const shot = r => {
              Object.assign(r.pools.EnemyProjectiles.take(),
                { x:r.player.x, y:r.player.y, vx:0, vy:0, ttl:3, z:18, vz:0, owner:-1 });
              r.step(1 / 60);
              expect(r.pools.EnemyProjectiles.count === 0, 'Az ütközött lövedék bent maradt a tárolóban.');
            };
            try {
              Math.random = () => 0.1;
              await store.update(s => {
                for (const id of sets6[5].pieces) {
                  store.addItem(s, id);
                  s.equipped[itemData[id].slot] = id;
                }
              });
              const defender = create();
              expect(defender.gear.shields === 3, 'Hiányzik a három kezdeti csontpajzs.');
              defender.dash();
              shot(defender);
              expect(defender.gear.shields === 3, 'A suhanás még mindig elfogyasztja a pajzsot.');
              defender.dashTime = 0;
              defender.invulnerable = 5;
              shot(defender);
              expect(defender.gear.shields === 3, 'Sérthetetlenség alatt csökkent a pajzs.');
              defender.invulnerable = 0;
              cheats.god = true;
              shot(defender);
              expect(defender.gear.shields === 3, 'Halhatatlanság alatt csökkent a pajzs.');
              cheats.god = false;
              defender.hero.power = 'dodge';
              defender.hero.evasion = 100;
              shot(defender);
              expect(defender.powers.evaded && defender.gear.shields === 3, 'A passzív kitérés nem előzi meg a csontpajzsot.');
              defender.hero.evasion = 0;
              defender.invulnerable = 0;
              for (let n = 2; n >= 0; n--) {
                shot(defender);
                expect(defender.gear.shields === n && defender.hud.hp === defender.hud.max,
                  'Az egyik csontpajzs nem pontosan egy támadó lövedéket állított meg.');
              }
              shot(defender);
              expect(defender.hud.hp < defender.hud.max, 'A negyedik lövedéknek sebeznie kell.');
              const melee = create();
              melee.hurt();
              expect(melee.gear.shields === 3 && melee.hud.hp < melee.hud.max, 'A közelharci ütés csontpajzsot fogyaszt.');

              const burst = enemies.findIndex(e => e.ai === 'burst' && e.rank === 'normal');
              const addBurst = (r, dx) => {
                const f = createFoe(burst, r.foes.length, {x:r.player.x + dx,y:r.player.y}, r.room, 1, false);
                r.foes.push(f);
                return f;
              };
              const natural = create();
              natural.foes.length = 0;
              const suicide = addBurst(natural, 45);
              const oldJournal = store.getState().journal[burst];
              natural.hero.leech = 50;
              natural.hud.hp = 60;
              natural.combat.v.shards = 2;
              natural.combat.v.snack = 10;
              natural.ai.attack(suicide, natural.player, 'burst', 0, false);
              for (let i=0; i<70 && suicide.hp>0; i++) natural.step(1/60);
              expect(suicide.hp === 0, 'Az ellenfél természetes robbanása nem futott le.');
              expect(natural.hud.hp < 60 && natural.arena.hazards.count > 0, 'A robbanás nem maradt működő veszély.');
              expect(natural.stats.total === 0 && natural.stats.combo === 0 && natural.stats.kills === 0 &&
                     natural.hud.kills === 0 && store.getState().journal[burst] === oldJournal &&
                     natural.drops.length === 0 && natural.pools.Pickups.count === 0 &&
                     natural.pools.PlayerProjectiles.count === 0,
                     'A nem sebzett ellenfél önrobbanása játékosjutalmat vagy láncreakciót adott.');

              const credited = create();
              credited.foes.length = 0;
              const target = addBurst(credited, 45);
              credited.combat.v.shards = 2;
              credited.combat.v.snack = 10;
              credited.hero.leech = 50;
              credited.hud.hp = 40;
              credited.hit(target, 10, false, undefined, undefined, true);
              const afterWound = credited.hud.hp, originalDamage = credited.stats.total;
              credited.detonate(target);
              credited.detonate(target);
              await store.flushSaves();
              expect(credited.hud.hp === afterWound && credited.stats.total === originalDamage,
                     'Az önrobbanás a korábban sebzett célpontból életet vagy sebzést könyvelt.');
              expect(credited.stats.combo === 1 && credited.stats.kills === 1 &&
                     store.getState().journal[burst] === oldJournal + 1 &&
                     credited.pools.Pickups.count === 1 && credited.pools.PlayerProjectiles.count === 2,
                     'Sebzés után pontosan egyszer járnia kell a kreditnek és a szilánkhatásnak.');

              const withChain = create();
              withChain.foes.length = 0;
              const linked = addBurst(withChain, 45), neighbour = addBurst(withChain, 100);
              withChain.hero.leech = 50;
              withChain.hud.hp = 30;
              withChain.combat.v.finale = 20;
              withChain.hit(linked, 10, false, undefined, undefined, true);
              const hpAfterHit = withChain.hud.hp, neighbourBefore = neighbour.hp;
              withChain.detonate(linked);
              expect(neighbour.hp < neighbourBefore && withChain.hud.hp > hpAfterHit,
                     'A valódi másodlagos játékossebzés leech hatása elveszett.');
              return { projectileOrdering: true, unassisted: true, credited: true, secondaryDamage: true };
            } finally { Math.random = rng; }
            }"""
        )
        assert all(result.values()), result
        print("Harci regressziók rendben: lövedéksorrend, természetes és jóváírt önrobbanás, másodlagos sebzés.")
        browser.close()
