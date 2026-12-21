"""GA-01: real Room combat, save lock and the actual mobile revive dialog."""
import json
import os
from playwright.sync_api import sync_playwright, expect

URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")
SHOT_DIR = os.getenv("C_SCREENSHOTS", "test-results/c")
def check(browser):
    page = browser.new_page(viewport={"width":568,"height":320}, has_touch=True)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    seed = {"version":2,"gems":30,"gold":500,"settings":{"music":0,"sound":0}}
    page.add_init_script("if(!localStorage.getItem('verbogyo')) localStorage.setItem('verbogyo',"+json.dumps(json.dumps(seed))+")")
    try:
        page.goto(URL)
        page.evaluate("""async () => {
          const {Room} = await import('./src/engine/Room.ts');
          const original = Room.prototype.step;
          Room.prototype.step = function(dt) {
            window.cRoom = this;
            return original.call(this,dt);
          };
          window.lethal = (r) => {
            r.hud.hp = 1; r.invulnerable = 0; r.dashTime = 0;
            r.hero.evasion = 0; r.combat.invincible = 0;
            r.gear.loadout.effects.guard = 0; r.hurt();
          };
        }""")
        page.get_by_role("button", name="MÉSZÁRLÁS INDÍTÁSA").click()
        page.wait_for_function("window.cRoom != null")
        page.evaluate("lethal(cRoom)")
        dialog = page.get_by_role("alertdialog", name="VISSZATÉRÉS A HÚSDARÁLÓBA?")
        expect(dialog).to_be_visible()
        expect(dialog).to_contain_text("15 Vérgyémántért 50% ÉP-vel és 2,5 mp")
        assert page.evaluate("cRoom.mode === 'revive' && cRoom.canvas.inert && cRoom.hud.hp === 0")
        frozen = page.evaluate("cRoom.time")
        page.wait_for_timeout(200)
        assert page.evaluate("cRoom.time") == frozen
        # The visible mobile buttons both fit and provide a 44 px target.
        for button in dialog.get_by_role("button").all():
            box = button.bounding_box()
            assert box and box["height"] >= 44 and box["y"] >= 0 and box["y"]+box["height"] <= 320, box
        page.keyboard.press("Tab")
        assert page.evaluate("document.activeElement.closest('.revive-dialog') !== null")
        page.keyboard.press("Shift+Tab")
        assert page.evaluate("document.activeElement.closest('.revive-dialog') !== null")
        dialog.get_by_role("button", name="Újraéledés (15 Vérgyémánt)").click()
        expect(dialog).to_have_count(0)
        assert page.evaluate("""cRoom.paidRevived && cRoom.hud.hp === Math.ceil(cRoom.hud.max/2)
              && cRoom.invulnerable > 2 && cRoom.invulnerable <= 2.5
              && JSON.parse(localStorage.verbogyo).gems === 15""")
        # Another lethal blow after immunity expires cannot charge a second time.
        page.evaluate("lethal(cRoom)")
        expect(page.get_by_role("heading",name="Elvéreztél!")).to_be_visible(timeout=8000)
        assert page.evaluate("JSON.parse(localStorage.verbogyo).gems") == 15
        expect(dialog).to_have_count(0)

        # Exercise real engine methods without advancing the clock, including carry,
        # the two free effects, two simultaneous clicks, 15 exact, 14, decline, and stale balance.
        result=page.evaluate("""async () => {
          const {Room} = await import('./src/engine/Room.ts');
          const {SkillSystem} = await import('./src/engine/SkillSystem.ts');
          const store = await import('./src/store/gameStore.ts');
          const yes = (x,msg) => { if(!x) throw Error(msg) };
          const make = (mode='campaign',carry,skills=new SkillSystem(Math.random,store.getState().profile)) => {
            const canvas=document.createElement('canvas');
            canvas.style.cssText='width:568px;height:320px'; document.body.appendChild(canvas);
            const r=new Room(canvas,()=>({god:false,kill:false,speed:1}),()=>{},()=>{},skills,
              {profileId:store.getState().profile,mode,level:1,trial:{day:1,world:0,mutator:0}},carry);
            r.loop.stop();
            return r;
          };
          const clean = r => {r.destroy();r.canvas.remove()};
          const seed = async (gems,talent=0) => store.update(s=>{s.gems=gems;s.talents[11]=talent});
          await seed(15);
          const hazards=make();
          hazards.hud.hp=1; hazards.invulnerable=0; hazards.hero.evasion=0;
          hazards.gear.loadout.effects.guard=0;
          hazards.arena.clock=1000;
          hazards.arena.hazards.count=0;
          hazards.arena.add('saw',hazards.player,90,0,2);
          hazards.arena.add('lava',hazards.player,90,.01,2);
          let extraHazard=0;
          hazards.arena.advance(.02,hazards.room,hazards.player,false,hazards.trapContact,()=>extraHazard++);
          yes(hazards.mode==='revive' && extraHazard===0,'halál után ugyanabban a képkockában is futott csapda');
          hazards.acceptDeath(); await store.flushSaves(); clean(hazards);
          await seed(15);
          const r=make();
          lethal(r);
          yes(r.mode==='revive','pontos 15 nem kínálja fel');
          const results=await Promise.all([r.payRevive(),r.payRevive()]);
          yes(results.filter(Boolean).length===1 && store.getState().gems===0 &&
            r.hud.hp===Math.ceil(r.hud.max*.5) && r.invulnerable===2.5, 'nem atomi vagy ismételt levonás');
          const carry=r.carry; clean(r);
          await seed(60);
          const continued=make('daily',carry);
          lethal(continued);
          yes(continued.mode!=='revive' && continued.dying>0,'a szobaváltás új esélyt adott');
          clean(continued);
          await seed(14);
          const poor=make('endless'); lethal(poor); await store.flushSaves();
          yes(poor.mode==='lost' && store.getState().gems===14,'14 gyémánttal álajánlat');
          clean(poor);
          await seed(30,1);
          const talent=make(); lethal(talent);
          yes(talent.mode==='fight' && talent.hud.hp===Math.ceil(talent.hud.max*.3) &&
            store.getState().gems===30,'ingyenes Második Esély helyett fizetett');
          lethal(talent); yes(talent.mode==='revive','elfogyott ingyenes esély után nincs ajánlat');
          talent.acceptDeath(); await store.flushSaves();
          yes(talent.mode==='lost' && store.getState().gems===30,'elutasítás levont');
          clean(talent);
          await seed(30);
          const skill=make(); skill.combat.v.immortal=45; lethal(skill);
          yes(skill.mode==='fight' && skill.hud.hp===Math.ceil(skill.hud.max*.45) &&
            store.getState().gems===30,'Halhatatlan Düh helyett fizetett');
          clean(skill);
          await seed(15);
          const stale=make(); lethal(stale);
          await seed(14);
          yes(!(await stale.payRevive()) && stale.mode==='lost' && store.getState().gems===14,
            'időközben elfogyott egyenleg mégis levonás/feltámadás');
          clean(stale);
          await store.flushSaves();
          return true;
        }""")
        assert result and not errors, errors
        print("GA-01: fizetős újraéledés, 2. halál, szobaváltás, ingyenes visszatérés, 14/15 határ, párhuzamos kattintás, elutasítás és stale egyenleg rendben.")
    except Exception:
        os.makedirs(SHOT_DIR, exist_ok=True)
        page.screenshot(path=f"{SHOT_DIR}/paid-revive.png")
        raise
    finally:
        page.close()

if __name__ == "__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            check(browser)
        finally:
            browser.close()
