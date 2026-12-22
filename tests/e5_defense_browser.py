"""Record actual Room audio cues without relying on speakers or audio autoplay."""
import os
from playwright.sync_api import sync_playwright

if __name__ == '__main__':
    with sync_playwright() as pw:
        kind = os.getenv('BROWSER', 'chromium')
        options = {'executable_path': os.environ['CHROMIUM_PATH']} if kind == 'chromium' and os.getenv('CHROMIUM_PATH') else {}
        browser = getattr(pw, kind).launch(**options)
        page = browser.new_page(viewport={'width': 1024, 'height': 650})
        page.goto(os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/'))
        page.evaluate('''async () => {
          const base = location.pathname.replace(/\\/?$/, '/');
          const { Room } = await import(base + 'src/engine/Room.ts');
          const { SkillSystem } = await import(base + 'src/engine/SkillSystem.ts');
          const { audioSynth } = await import(base + 'src/engine/AudioSynth.ts');
          const store = await import(base + 'src/store/gameStore.ts');
          const canvas = document.createElement('canvas');
          canvas.style.cssText = 'width:1000px;height:640px';
          document.body.appendChild(canvas);
          const profileId = store.getState().profile;
          const room = new Room(canvas, () => ({ god:false,kill:false,speed:1 }), () => {}, () => {},
            new SkillSystem(Math.random, profileId), { profileId, level:1, mode:'campaign', trial:{day:1,world:0,mutator:0} });
          room.loop.stop();
          room.cooldown = 1e4;
          room.arena.clock = 1e4;
          room.hero.power = 'rage';
          room.hero.evasion = 0;
          room.gear.loadout.effects.guard = 0;
          room.gear.shields = 0;
          room.combat.shields = 0;
          const cues = [], original = audioSynth.play, rng = Math.random;
          audioSynth.play = (cue, ...args) => { cues.push(cue); return true; };
          const check = (cond, msg) => { if (!cond) throw new Error(msg + ': ' + cues.join(',')); };
          const expect = (cue, how) => {
            cues.length = 0;
            room.invulnerable = 0;
            how();
            check(cues.filter(v => v === cue).length === 1 && !cues.includes('hurt'), cue);
          };
          const p = room.player;
          const hurt = () => room.hurt(undefined, p);
          try {
            Math.random = () => .01;
            cues.length = 0;
            room.invulnerable = 5;
            hurt();
            check(!cues.includes('hurt'), 'sérthetetlenség');
            expect('evade', () => { room.hero.evasion = 100; hurt(); });
            room.hero.evasion = 0;
            expect('parry', () => { room.gear.loadout.effects.guard = 60; hurt(); });
            room.gear.loadout.effects.guard = 0;
            expect('boneShield', () => { room.gear.shields = 1; hurt(); });
            expect('holyShield', () => { room.combat.shields = 1; hurt(); });
            cues.length = 0;
            room.invulnerable = 0;
            hurt();
            check(cues.filter(v => v === 'hurt').length === 1, 'valódi sérülés');
            const foe = room.foes[0];
            foe.shield = 10000;
            expect('shieldHit', () => room.hit(foe, 10, false));
            foe.shield = 1;
            expect('shieldBreak', () => room.hit(foe, 10, false));
            room.hud.hp = room.hud.max - 10;
            cues.length = 0;
            for (let i=0;i<5;i++) room.healFromDamage(.1);
            check(!cues.includes('heal'), 'apró leech');
            expect('heal', () => room.healFromDamage(8));
            room.time += 1;
            room.hud.hp = room.hud.max - 15;
            room.combat.v.bite = 100;
            expect('heal', () => room.combat.drain(10, false));
            room.combat.v.bite = 0;
            room.hud.hp = room.hud.max;
            expect('heal', () => {
              room.sausage(p);
              room.pools.Pickups.entries[0].ttl = 0;
              room.step(1/60);
            });
            room.combat.glitch = 2;
            expect('deflect', () => {
              Object.assign(room.pools.EnemyProjectiles.take(), {x:p.x,y:p.y,vx:0,vy:0,ttl:3,z:18,vz:0,owner:-1});
              room.step(1/60);
            });
            room.combat.glitch = 0;
            const obstacle = room.arena.props.find(o => o.kind === 'column');
            expect('obstacleBounce', () => {
              for (let i=0;i<2;i++) Object.assign(room.pools.PlayerProjectiles.take(), {x:obstacle.x,y:obstacle.y,vx:0,vy:0,ttl:3,z:18,vz:0,owner:-1});
              room.step(1/60);
            });
          } finally { audioSynth.play = original; Math.random = rng; room.destroy(); }
        }''')
        print('Harci védelmek, valódi ÉP-visszatöltés, lövedék-eltérítés, akadályhang: rendben.')
        browser.close()
