"""Exercise the live Room canvas via Vite (optional SCREENSHOT_DIR)."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 1000, "height": 560}, device_scale_factor=1)
    page_errors = []
    page.on("pageerror", lambda exc: page_errors.append(str(exc)))
    page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
    page.locator(".modes .endless").wait_for()
    for level, danger, gore in ((level, danger, gore) for level, danger in ((11, "bricks"), (81, "acid"),
            (111, "current"), (171, "lava"), (181, "light"), (191, "rune")) for gore in range(3)):
        result = page.evaluate(r"""async ({level, danger, gore}) => {
          const base = location.pathname.replace(/\/?$/, '/');
          const [{ Room }, { SkillSystem }, { update, getState }, { paintZone }] = await Promise.all([
            'engine/Room', 'engine/SkillSystem', 'store/gameStore', 'graphics/ArenaRenderer',
          ].map(p=>import(base + 'src/' + p + '.ts')));
          await update(s => { s.settings.gore = gore; s.settings.shake = false; });
          const canvas = document.createElement('canvas');
          canvas.id = 'arena-proof';
          canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:10000';
          document.querySelector('#arena-proof')?.remove();
          document.body.append(canvas);
          const profileId = getState().profile;
          const room = new Room(canvas, () => ({god:false,kill:false,speed:1}), () => {}, () => {},
            new SkillSystem(Math.random,profileId), {profileId,level,mode:'campaign',trial:{day:1,world:0,mutator:0}});
          room.loop.stop();
          await new Promise(r => setTimeout(r, 140));
          const warning = room.arena.add(danger, {x: room.w * 0.58,y:room.h * 0.4}, 57, 1, 2);
          warning.age = 0.4;
          const active = room.arena.add(danger, {x: room.w * 0.35,y:room.h * 0.66}, 53, 1, 2);
          active.age = 1.2;
          room.draw();
          // Check actual cached terrain pixels, not only the data catalogue.
          const terrainColors = {
            11: [[166,91,148],[91,155,129],[113,89,77]],
            17: [[79,72,80],[239,157,76],[81,45,57]],
            18: [[197,213,218],[247,217,139],[238,244,239]],
          }[room.room.world];
          const terrain = [];
          if (terrainColors) {
            const ground = room.renderer.ground;
            const pixels = ground.getContext('2d').getImageData(0,0,ground.width,ground.height).data;
            for (const [red,green,blue] of terrainColors) {
              let count=0;
              for (let k=0;k<pixels.length;k+=4)
                if (Math.abs(pixels[k]-red)<=2 && Math.abs(pixels[k+1]-green)<=2 &&
                    Math.abs(pixels[k+2]-blue)<=2 && pixels[k+3]>245) count++;
              terrain.push(count);
            }
          }
          room.destroy();
          const px = document.createElement('canvas');
          px.width = px.height = 240;
          const c = px.getContext('2d');
          paintZone(c,{...warning,x:110,y:110,r:35},0);
          const rgb = (x,y)=>[...c.getImageData(x,y,1,1).data];
          // Sample between cardinal ticks so both rim layers are exposed.
          const pale = rgb(142,118), edge = rgb(146,118);
          c.clearRect(0,0,240,240);
          paintZone(c,{...warning,x:45,y:100,r:20,length:135,angle:0},0);
          const beamPale = rgb(105,79), beamDark = rgb(105,77);
          return {world:room.room.world,pale,edge,beamPale,beamDark,terrain};
        }""", {"level":level,"danger":danger,"gore":gore})
        assert result["world"] == (level-1)//10, result
        assert result["pale"][0] > 220 and result["pale"][1] > 200, result
        assert max(result["edge"][:3]) < 55 and result["edge"][3] > 200, result
        assert result["beamPale"][0] > 220 and max(result["beamDark"][:3]) < 70, result
        if result["world"] in (11, 17, 18):
            assert len(result["terrain"]) == 3 and min(result["terrain"]) > 20, result
        if out := os.getenv("SCREENSHOT_DIR"):
            Path(out).mkdir(exist_ok=True, parents=True)
            page.locator("#arena-proof").screenshot(path=str(Path(out) / f"world-{result['world']+1:02}-gore-{gore}.png"))
    page.set_viewport_size({"width":3440,"height":1440})
    geometry = page.evaluate(r"""async () => {
      const base = location.pathname.replace(/\/?$/, '/');
      const [{ Room }, { SkillSystem }, { getState }] = await Promise.all(['engine/Room','engine/SkillSystem','store/gameStore']
        .map(p => import(base+'src/'+p+'.ts')));
      const c = document.querySelector('#arena-proof');
      const profileId = getState().profile;
      const room = new Room(c, () => ({god:false,kill:false,speed:1}), () => {}, () => {},
        new SkillSystem(Math.random,profileId), {profileId,level:1,mode:'endless',trial:{day:1,world:0,mutator:0}});
      room.loop.stop();
      const coords = () => JSON.stringify(room.arena.props.map(({x,y,kind})=>({x,y,kind})));
      const first = coords();
      const layouts = [room.room.layout];
      let consistent = true;
      for (let i=0;i<10;i++) {
        room.foes.length = 0;
        room.advanceWave();
        layouts.push(room.room.layout);
        if (i<9) consistent = consistent && first === coords();
        room.grant(room.skills.choices[0].id);
      }
      room.draw();
      room.destroy();
      return {w:room.w,h:room.h,world:room.room.world,layouts,consistent,rebuilt:first!==coords(),
        bounded:room.arena.props.every(p=>p.x>=0 && p.y>=0 && p.x<=room.w && p.y<=room.h)};
    }""")
    assert abs(geometry["w"]/geometry["h"] - 3440/1440) < 0.001 and geometry["h"] == 540, geometry
    assert geometry["world"] == 1 and geometry["consistent"] and geometry["rebuilt"] and geometry["bounded"], geometry
    assert len(set(geometry["layouts"][:10])) == 1, geometry
    if out := os.getenv("SCREENSHOT_DIR"):
        page.locator("#arena-proof").screenshot(path=str(Path(out) / "ultrawide-3440x1440.png"))
    assert not page_errors, page_errors
    print("Hat kiemelt világ, mindhárom brutalitás, 21:9 erőtér és 11. hullámos biomcsere rendben.")
    browser.close()
