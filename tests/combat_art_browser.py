"""Validate combat-only sprite cutouts, stance pivots and event-driven muzzle VFX."""
import os
import shutil
from playwright.sync_api import sync_playwright


if __name__ == "__main__":
    with sync_playwright() as pw:
        kind = os.getenv("BROWSER", "chromium")
        options = {"executable_path": os.getenv("CHROMIUM_PATH") or shutil.which("chromium")} if kind == "chromium" else {}
        browser = getattr(pw, kind).launch(**options)
        page = browser.new_page(viewport={"width": 1120, "height": 565})
        page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
        report = page.evaluate(
            r"""async () => {
            const base = location.pathname.replace(/\/?$/, '/');
            const { foeImage, heroBodyAnchor, loadHero, sprite } = await import(base + 'src/graphics/SpriteRenderer.ts');
            const { createFoe, EnemyAI } = await import(base + 'src/engine/Enemies.ts');
            const { createPools } = await import(base + 'src/engine/ObjectPool.ts');
            const { encounter } = await import(base + 'src/data/biomes20.ts');
            const check = (condition, detail) => { if (!condition) throw new Error(detail); };
            const source = async path => {
              const img = new Image(); img.src = base + 'assets/' + path; await img.decode(); return img;
            };
            const canvasFor = image => { const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; canvas.getContext('2d').drawImage(image, 0, 0); return canvas; };
            const colors = (canvas,x,y) => [...canvas.getContext('2d').getImageData(Math.round(x*canvas.width),Math.round(y*canvas.height),1,1).data];
            const data = (canvas) => canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
            // B-package checks remain on the original Annabella beam removal and
            // extended crown/boots of Szent Diabétesz and Télapó-Terminátor.
            const points = {11:[0.90, 0.43],13:[0.50, 0.03],14:[0.75, 0.98]};
            const cutouts = [3,10,16,19,20];
            // Interior pixels of recovered extremities on the E4 combat atlas:
            // claws and paws; broom/boots; worm arch; wing tips and swords;
            // two horn tips, crown and both feet.
            const recovered = {3:[[.14,.276],[.89,.721],[.276,.929],[.708,.929]],
              10:[[.943,.845],[.412,.864],[.586,.935]],16:[[.722,.049],[.391,.716]],
              19:[[.109,.065],[.885,.065],[.109,.886],[.874,.87]],
              20:[[.172,.086],[.771,.038],[.437,.04],[.266,.93],[.662,.932]]};
            const result = {};
            for (const n of [3,10,11,13,14,16,19,20]) {
              const original = await source('bosses/' + n + '.png');
              const isExtended = [3,10,13,14,16,19,20].includes(n);
              const extended = isExtended ? await source('bosses/' + n + '_combat.png') : original;
              foeImage(n + 31);
              let art;
              for (let retry=0; retry<60; retry++) {
                art = foeImage(n+31);
                if (art instanceof HTMLCanvasElement && art.width === extended.width && art.height === extended.height) break;
                await new Promise(r=>setTimeout(r,25));
              }
              check(art instanceof HTMLCanvasElement,'Missing alpha mask for #' + n);
              check(art === foeImage(n + 31),'Combat art was not cached for #' + n);
              check(colors(art,0.015,0.015)[3] === 0,'Opaque portrait corner for #' + n);
              check(colors(art,n===16 ? 0.35 : 0.51,0.57)[3] > 220,'Missing body for #' + n);
              if (cutouts.includes(n)) {
                const png = canvasFor(extended), px = data(png), actual = data(art);
                check(art.width===png.width && art.height===png.height,'Wrong source dimensions for #' + n);
                check(px.every((v,i)=>v===actual[i]),'Re-clipped the alpha combat cutout for #' + n);
                let border=true, active=0, brilliantPink=0;
                for(let y=0;y<art.height;y++) for(let x=0;x<art.width;x++) {
                  const i=(y*art.width+x)*4;
                  if(x===0||x===art.width-1||y===0||y===art.height-1) border &&= actual[i+3]===0;
                  if(actual[i+3]>128) { active++; if(actual[i]>220&&actual[i+2]>180&&actual[i+2]>actual[i+1]+15) brilliantPink++; }
                }
                check(border && active>15000,'No clear outer alpha margin or incomplete figure #' + n);
                if(n===20) check(brilliantPink/active<.007,'Pink laser still painted on combat figure: ' + brilliantPink/active);
                for(const point of recovered[n]) check(colors(art,...point)[3]>110,'Recovered extremity disappeared for #'+n+': '+point);
                result[n]={cutout:true,active,pink:brilliantPink};
              } else {
                const spot=colors(art,...points[n]);
                if(isExtended) {
                  check(art.width===extended.width&&art.height===extended.height,'The widened crop was not used for #' + n);
                  check(spot[3]>110,'Missing recovered extremity for #' + n + ': ' + spot);
                } else check(spot[3]===0,'Beam ignored the cutout for #' + n);
                result[n]={blankCorner:true,body:true,detail:spot};
              }
            }
            check(heroBodyAnchor('split',3)===0.38&&heroBodyAnchor('split',1)===0.5&&
              heroBodyAnchor('plague',1)===0.43&&heroBodyAnchor('plague',3)===0.5,'Existing stance offsets changed');
            for(const id of [5,8]) {
              const original=await source('characters/'+(id+1)+'-action.png');
              const selected=loadHero(id)[3]; await selected.decode();
              check(selected.src.endsWith((id+1)+'-action-combat.png'),'Combat uses the baked projectile hero pose');
              check(selected.naturalWidth===original.naturalWidth&&selected.naturalHeight===original.naturalHeight,'Combat pose changed its rig dimensions');
              const old=canvasFor(original), edited=canvasFor(selected), d=data(edited), before=data(old);
              const threshold=id===5?280:360;
              let oldRight=0,newRight=0;
              for(let y=0;y<edited.height;y++) for(let x=threshold;x<edited.width;x++) {
                oldRight+=before[(y*edited.width+x)*4+3]>128;
                newRight+=d[(y*edited.width+x)*4+3]>128;
              }
              check(oldRight>10&&newRight===0,'Detached projectile/mist remained in combat art for hero '+(id+1));
              result['hero'+(id+1)]={oldRight,newRight};
            }
            const image=foeImage(30); if(image.decode) await image.decode();
            const pools=createPools(), room=encounter(1,'campaign');
            const e=createFoe(30,0,{x:200,y:200},room,1,false);
            const ai=new EnemyAI({},pools.EnemyProjectiles);
            check(e.muzzleFlashRemaining===0,'Muzzle flash starts at idle');
            while(pools.EnemyProjectiles.take()){};
            ai.volley(e,0,false,false);
            check(e.muzzleFlashRemaining===0,'Saturated pool triggered a phantom muzzle flash');
            pools.EnemyProjectiles.count=0;
            ai.volley(e,0,false,false);
            check(pools.EnemyProjectiles.count===1&&e.muzzleFlashRemaining===.1,'No flash on real shot');
            const shotTimer=e.muzzleFlashRemaining;
            const render=() => { const c=document.createElement('canvas'); c.width=c.height=160; const ctx=c.getContext('2d'); ctx.translate(80,80); sprite(ctx,e,1); return data(c); };
            const flashing=render();e.muzzleFlashRemaining=0;const idle=render();
            check(flashing.some((v,i)=>v!==idle[i]),'Accepted shot did not paint a muzzle VFX');
            e.muzzleFlashRemaining=shotTimer;e.anim.held=true;ai.advance(e,{x:10,y:10},room,.11,0,1,()=>{},()=>{});check(e.muzzleFlashRemaining===0,'A stun must not retain an expired muzzle flash');
            const expired=render();e.muzzleFlashRemaining=0;const renderCached=render();
            check(expired.every((v,i)=>v===renderCached[i]),'Expired muzzle VFX was not cleared');
            return {...result,muzzle:true};
            }"""
        )
        print(report)
        browser.close()
