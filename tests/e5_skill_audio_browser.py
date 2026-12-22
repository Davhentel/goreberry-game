"""E5-05: listen to actual Room event dispatch without requiring an audio device."""
import os
from playwright.sync_api import sync_playwright

if __name__ == '__main__':
    with sync_playwright() as pw:
        kind = os.getenv('BROWSER', 'chromium')
        options = {'executable_path': os.getenv('CHROMIUM_PATH')} if kind == 'chromium' and os.getenv('CHROMIUM_PATH') else {}
        browser = getattr(pw, kind).launch(**options)
        page = browser.new_page(viewport={'width': 1024, 'height': 650})
        page.goto(os.getenv('URL', 'http://127.0.0.1:4173/goreberry-game/'))
        result = page.evaluate('''async () => {
          const base = location.pathname.replace(/\\/?$/, '/');
          const { Room } = await import(base+'src/engine/Room.ts');
          const { SkillSystem } = await import(base+'src/engine/SkillSystem.ts');
          const { createFoe } = await import(base+'src/engine/Enemies.ts');
          const { audioSynth } = await import(base+'src/engine/AudioSynth.ts');
          const store = await import(base+'src/store/gameStore.ts');
          const { daily } = await import(base+'src/data/biomes20.ts');
          const cue = [], play = audioSynth.play;
          audioSynth.play = (name) => { cue.push(name); return true; };
          const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
          const count = key => cue.filter(c => c===key).length;
          const today = daily();
          const rooms = [];
          const create = (level=1, mode='campaign', ids=[]) => {
            const canvas = document.createElement('canvas');
            canvas.style.cssText='width:640px;height:360px'; document.body.appendChild(canvas);
            const profileId = store.getState().profile;
            const skills = new SkillSystem(Math.random,profileId);
            ids.forEach(id => skills.grant(id));
            const r = new Room(canvas, () => ({god:false,kill:false,speed:1}), () => {}, () => {}, skills,
              { profileId,mode,level,trial:today });
            r.loop.stop(); r.hero.evasion=0; r.arena.clock=1000; rooms.push(r); return r;
          };
          let release;
          try {
            await store.update(s => { s.gems=100; s.settings.gore=0; });
            create(5);
            expect(count('miniBoss')===1,'Kisfőellenfél belépője hiányzik.');
            const r = create();
            cue.length=0;
            let target = createFoe(0,0,{x:300,y:200},r.room,1,false);
            target.hp=target.max=10000; target.shield=0; r.foes=[target];
            r.hit(target,1,false,'normal');
            expect(count('confetti')===1 && count('click')===0, 'Cuki találat: konfetti helyett kattintás.');
            cue.length=0;
            for (const n of [3,10,25,50]) {
              r.stats.combo=n-1;
              target=createFoe(0,0,{x:300,y:200},r.room,1,false);
              target.hp=1; target.shield=0; r.foes=[target]; r.hit(target,10000,false);
              expect(count('combo'+n)===1,'Hiányzik vagy ismétlődik a kombó '+n);
              target=createFoe(0,0,{x:300,y:200},r.room,1,false);
              target.hp=1; target.shield=0; r.foes=[target]; r.hit(target,10000,false);
              expect(count('combo'+n)===1,'A következő ölés újra lejátszotta: '+n);
            }
            const immortal=create(1,'campaign',[80]);
            cue.length=0; immortal.hud.hp=1; immortal.hurt();
            expect(count('revive')===1 && count('explosion')===0,'Piroska feltámadása kevert vagy ismételt hang.');
            const offer=create();
            cue.length=0; offer.hud.hp=1; offer.hurt();
            expect(offer.mode==='revive' && count('reviveOffer')===1,'Feltámadás ablakának nincs hangja.');
            for (const [mode,level,key] of [['campaign',500,'campaignFinale'],['daily',today.world*10+10,'dailyFinale']]) {
              const f=create(level,mode); cue.length=0;
              let lockReady;
              const held=new Promise(resolve => lockReady=resolve);
              const lock=navigator.locks.request('verbogyo-save-write',()=>new Promise(resolve=>{ release=resolve; lockReady(); }));
              await held;
              const finishing=f.finish(true), pending=f.pendingCommit;
              await new Promise(resolve=>setTimeout(resolve,30));
              expect(count(key)===0,'Finálé a mentés előtt lejátszva.');
              release(); release=undefined; await lock; await finishing;
              expect(count(key)===1 && !!store.getState().runCommits[pending.commitId], 'A mentett finálé hangja hiányzik.');
              f.pendingCommit=pending; await f.completeFinish(pending);
              expect(count(key)===1,'A már mentett futam nyugtája újra lejátszotta a finálét.');
            }
            return true;
          } finally {
            if(release) release();
            for(const r of rooms) { r.destroy(); r.canvas.remove(); }
            audioSynth.play=play;
          }
        }''')
        assert result
        print('E5 harci eseményhang: kisfőellenfél, kombók, Cuki, feltámadás, mentett finálék és nyugta.')
        browser.close()
