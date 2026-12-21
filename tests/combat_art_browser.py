"""Validate combat-only sprite cutouts and stance pivots using the Vite dev server."""
import os
import shutil
from playwright.sync_api import sync_playwright


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium")
        )
        page = browser.new_page(viewport={"width": 1120, "height": 565})
        page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
        report = page.evaluate(
            r"""async () => {
            const base = location.pathname.replace(/\/?$/, '/');
            const { foeImage, heroBodyAnchor } = await import(base + 'src/graphics/SpriteRenderer.ts');
            const check = (condition, detail) => { if (!condition) throw new Error(detail); };
            const source = async (n, name = '') => {
              const img = new Image();
              img.src = base + 'assets/bosses/' + n + name + '.png';
              await img.decode();
              return img;
            };
            const colors = (canvas, x, y) =>
              [...canvas.getContext('2d').getImageData(Math.round(x * canvas.width),
                Math.round(y * canvas.height), 1,1).data];
            const points = {11:[0.90, 0.43], 13:[0.50, 0.03], 14:[0.75, 0.98],
                16:[0.64, 0.02], 20:[0.09, 0.66]};
            const result = {};
            for (const n of [11, 13, 14, 16, 20]) {
              const original = await source(n);
              const isExtended = [13,14,16].includes(n);
              const extended = isExtended ? await source(n, '_combat') : original;
              foeImage(n + 31);
              let art;
              for (let retry = 0; retry < 40; retry++) {
                art = foeImage(n + 31);
                if (art instanceof HTMLCanvasElement && art.width === extended.width &&
                    art.height === extended.height) break;
                await new Promise(r => setTimeout(r, 25));
              }
              check(art instanceof HTMLCanvasElement, 'Missing alpha mask for #' + n);
              check(art === foeImage(n + 31), 'Combat art was not cached for #' + n);
              check(colors(art, 0.015, 0.015)[3] === 0, 'Opaque portrait corner for #' + n);
              check(colors(art, 0.51, 0.57)[3] === 255, 'Missing body for #' + n);
              const spot = colors(art, ...points[n]);
              if (isExtended) {
                check(art.width === extended.width && art.height === extended.height,
                  'The widened crop was not used for #' + n);
                check(spot[3] > 110, 'Missing recovered extremity for #' + n + ': ' + spot);
              } else check(spot[3] === 0, 'Beam ignored the cutout for #' + n);
              result[n] = { blankCorner: true, body: true, detail: spot };
            }
            check(heroBodyAnchor('split',3) === 0.38 && heroBodyAnchor('split',1) === 0.5
              && heroBodyAnchor('plague',1) === 0.43 && heroBodyAnchor('plague',3) === 0.5,
              'Only the action archer and side-view doctor receive the stance offset');
            return result;
            }"""
        )
        print(report)
        browser.close()
