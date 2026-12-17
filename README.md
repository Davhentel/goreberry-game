# VÉRBOGYÓ: Vidám Kis Mészárlás

A Kínzó-Táborból indítható háromhullámos harci próbaszoba. A játék magyar nyelvű és a böngészőben menti a haladást.

## Indítás

Node.js 24 és npm szükséges. A képek a tárolóban vannak, így az indításhoz nem kell újra előállítani őket.

```sh
npm ci
npm run dev
```

A fejlesztői kiszolgáló által kiírt címen a `/goreberry-game/` útvonalat nyisd meg.

- A **Mészárlás indítása** az aktuális pályára visz. Az alatta lévő pályanévvel válthatsz szintet.
- **Archero Automata** módban mozogj a WASD billentyűkkel, a nyilakkal vagy a képernyő bal oldalán húzva az ujjad. A karakter megálláskor a legközelebbi célpontra lő.
- **Kétkaros** módban egérrel vagy a jobb hüvelykujjaddal célozhatsz mozgás közben is. A kitéréshez használd a szóközt vagy a jobb alsó gombot.
- Az Esc és a szünetgomb megállítja a harcot. Innen is eléred az Admin és a Beállítások panelt.
- A próbaszoba hat bónuszt kínál. Az Adminban a kereshető képességekhez és evolúciókhoz rendelt próbahatás a név alatt olvasható. A táborban hozzáadott bónusz a következő futamban érvényes. A későbbi fázisokat a [fejlesztési terv](docs/CODEX_FAZISOK.md) részletezi.

A mentést a Beállításokban JSON-fájlként exportálhatod és betöltheted. A teljes törlés két megerősítés után az adott webhely **teljes localStorage-tartalmát** törli. Azonos GitHub Pages-tartományon lévő más projektek mentéseit is érintheti.

## Grafikai állományok

A 24 eredeti JPEG a [grafikai atlaszban](docs/art-bible/README.md) található. Újraszeletelés Python 3.12-vel, virtuális környezetben:

```sh
python3 -m pip install -r scripts/requirements.txt
npm run assets
```

A kimenet a `public/assets/` mappába kerül. Az ikonok számozása a lapok sorrendjét követi. A specifikáció szerinti azonosítókat a `src/graphics/IconRegistry.tsx` rendeli hozzájuk.

## Ellenőrzés és közzététel

```sh
npx tsc --noEmit
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

A futó előnézet ellen másik terminálban indítható a böngészős próba. Elkülönített Chromium-munkamenetben ellenőrzi a menüket, az irányítást, a harcot, az Admin funkciókat, a mentést és a törlést.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/smoke.py
```

Ha a rendszerben már van `chromium`, a böngésző telepítése kihagyható. Másik kiszolgáló használatához az `URL` változóban add meg a teljes címet a `/goreberry-game/` végződéssel.

A GitHubon a **Settings → Pages → Build and deployment → Source** beállítás legyen **GitHub Actions**. A `.github/workflows/deploy.yml` minden `main` ágra küldött változtatásnál típusellenőrzést és buildet futtat, majd a `dist/` mappát publikálja.
