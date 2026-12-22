"""Render resolution changes the backing store only in the real Room and input engine."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    kind = os.getenv("BROWSER", "chromium")
    options = {"executable_path": os.environ["CHROMIUM_PATH"]} if kind == "chromium" and os.getenv("CHROMIUM_PATH") else {}
    browser = getattr(pw, kind).launch(**options)
    page = browser.new_page(viewport={"width": 667, "height": 375}, has_touch=True, device_scale_factor=2)
    page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
    try:
        # Use the actual settings UI, not direct storage tampering.
        page.get_by_role("button", name="Beállítások").first.click()
        for label in ["60 FPS (Ajánlott)", "120 FPS (Interpolált)", "Korlátlan", "Magas (Natív)", "Közepes (0,8×)", "Takarékos (0,6×)"]:
            assert page.get_by_role("button", name=label, exact=True).count() == 1, label
        assert page.get_by_role("button", name="60 FPS (Ajánlott)", exact=True).get_attribute("aria-pressed") == "true"
        assert page.get_by_role("button", name="Magas (Natív)", exact=True).get_attribute("aria-pressed") == "true"
        page.get_by_role("button", name="Bezárás").click()

        result = page.evaluate("""async () => {
          const base = location.pathname.replace(/\\/?$/, '/');
          const { Room } = await import(base + 'src/engine/Room.ts');
          const { SkillSystem } = await import(base + 'src/engine/SkillSystem.ts');
          const store = await import(base + 'src/store/gameStore.ts');
          const canvas = document.createElement('canvas');
          canvas.style.cssText = 'position:absolute;left:0;top:0;width:660px;height:370px;display:block';
          document.body.appendChild(canvas);
          const profileId = store.getState().profile;
          const room = new Room(canvas, () => ({god:false,kill:false,speed:1}), () => {}, () => {},
              new SkillSystem(() => 0.1, profileId),
              {profileId,level:2,mode:'campaign',trial:{day:1,world:0,mutator:0}});
          room.loop.stop();
          canvas.setPointerCapture = () => {};
          canvas.hasPointerCapture = () => false;
          canvas.releasePointerCapture = () => {};
          const touch = (type,id,x,y) => canvas.dispatchEvent(new PointerEvent(type,
              {pointerId:id, clientX:x, clientY:y, pointerType:'touch', bubbles:true}));
          try {
            await store.updateSettings({twin:true});
            const snapshots = [];
            for (const scale of [1,0.8,0.6]) {
              if (!await store.updateSettings({renderScale:scale})) throw Error('grafikai mentés sikertelen');
              room.draw(1);
              const o = room.arena.props.find(p => p.hp && p.kind !== 'switch');
              const p = o ? {x:o.x+1,y:o.y} : {x:0,y:0};
              const before = room.arena.obstacle(p,0);
              room.arena.resolve(p,16);
              room.controls.reset();
              touch('pointerdown',1,100,180);
              touch('pointerdown',2,480,180);
              touch('pointermove',1,133,155);
              touch('pointermove',2,511,220);
              const {right} = room.controls;
              const transform = canvas.getContext('2d').getTransform();
              snapshots.push({
                scale, dimensions:[canvas.width,canvas.height], css:[canvas.clientWidth,canvas.clientHeight],
                dpr:Math.min(2,window.devicePixelRatio || 1),
                geometry:[room.w,room.h,room.scale,room.player.x,room.player.y,
                  ...room.arena.props.flatMap(a=>[a.x,a.y,a.r]), ...room.foes.flatMap(e=>[e.x,e.y,e.r])],
                collision:[p.x,p.y,!!before],
                input:[room.controls.x,room.controls.y,right.dx,right.dy],
                transform:[transform.a,transform.d],
              });
              room.controls.reset();
            }
            return snapshots;
          } finally { room.destroy(); canvas.remove(); }
        }""")
        assert len(result) == 3, result
        first = result[0]
        for snap in result:
            assert snap["css"] == first["css"], result
            assert snap["geometry"] == first["geometry"], result
            assert snap["collision"] == first["collision"], result
            assert snap["input"] == first["input"], result
            assert all(abs(n) > 0.1 for n in snap["input"]), snap
            assert snap["dimensions"] == [round(n * snap["dpr"] * snap["scale"]) for n in snap["css"]], snap
            # The Canvas backing transform may be stored as float32 by Chromium.
            assert all(abs(a - d / c) < 1e-6 for a, d, c in zip(snap["transform"], snap["dimensions"], snap["css"])), snap
        print(f"{kind}: 1×/0,8×/0,6× backing store, azonos aréna, találat és két érintőkar rendben.")
    except Exception:
        out = Path(os.getenv("SCREENSHOT_DIR", "test-results/e6-render"))
        out.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=out / "failure.png", timeout=2000)
        raise
    finally:
        browser.close()
