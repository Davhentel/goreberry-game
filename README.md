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

## A kilenc játszható hős

A **Karakter** fülön koppints egy portréra. A nyilakkal négy nézet között válthatsz. A **Bónuszokkal** gomb a felszerelésed és a talentjeid hatását is beleszámítja az értékekbe. Fektetett telefonon a jobb oldali adatlap külön görgethető.

Piroska kezdettől játszható. Egy új hős 1000 Aranyfogért vagy 10 Vérgyémántért oldható fel. A vásárlással rögtön ki is választod. Kipróbáláshoz az **Admin** fülön az összes hőst egyszerre feloldhatod.

| Hős | Mire figyelj a harcban? |
| --- | --- |
| Piroska | Minden negyedik lövés robbanó muffin, amely a közelben állókat is meggyújtja. |
| Bömbölő Béla | Az ötödik találat hátralöki az ellenfeleket. A falnak csapódás tovább sebzi őket. |
| Csontrágó Csabi | Nyolc másodpercenként mérgező, lassító totemet idéz. Tartsd az ellenfeleket a zöld körben. |
| Hentes Huba | A sérülésektől felgyorsul és erősödik, legfeljebb 80%-kal. A forgó bárdok a közeli ellenfeleket vágják meg. |
| Kacagó Kíra | Alapból 20% az esélye a kitérésre. Sikeres kitérés után a következő támadás 300%-os kritikus sebzést és vérzést okoz. |
| Tűpárna Tibi | Minden harmadik lövés két nyílra válik szét. Mindkettő két célpontot találhat el. |
| Nekro-Nóri | A legyőzött ellenfelek felrobbannak. Legfeljebb három csontváznyúl harcol melletted. |
| Vérfarkas Vilmos | Tíz másodpercenként négy másodpercre átváltozik. Mérete 40%-kal nő, páncélja 20%-ról 30%-ra emelkedik. A földrengést körkörös karmolás követi. |
| Pestis Pál | A találatokkal halmozódik a fertőzés. A halálos savrobbanás továbbterjeszti, a szellem-százlábú pedig átsuhan az ellenfeleken. |

A harctér alján látod a képesség állapotát. A szünet és a kártyaválasztás idejére a visszaszámlálás is megáll.

## Grafikai állományok

A 24 eredeti JPEG a [grafikai atlaszban](docs/art-bible/README.md) található. Újraszeletelés Python 3.12-vel, virtuális környezetben:

```sh
python3 -m pip install -r scripts/requirements.txt
npm run assets
```

A kimenet a `public/assets/` mappába kerül. Az ikonok számozása a lapok sorrendjét követi. A specifikáció szerinti azonosítókat a `src/graphics/IconRegistry.tsx` rendeli hozzájuk.

## Ellenőrzés és közzététel

Az `npm test` mind a kilenc hős képességét ellenőrzi a harci motor másodpercenkénti 60 lépésével.

```sh
npm test
npx tsc --noEmit
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

A futó előnézet ellen másik terminálban indítható a böngészős próba. Elkülönített Chromium-munkamenetben ellenőrzi a menüket, a hősök 36 nézetét, a feloldást mindkét pénznemmel, az irányítást, a harcot, az Admin funkciókat, a mentést és a törlést.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/smoke.py
```

Ha a rendszerben már van `chromium`, a böngésző telepítése kihagyható. Másik kiszolgáló használatához az `URL` változóban add meg a teljes címet a `/goreberry-game/` végződéssel.

A GitHubon a **Settings → Pages → Build and deployment → Source** beállítás legyen **GitHub Actions**. A `.github/workflows/deploy.yml` minden `main` ágra küldött változtatásnál típusellenőrzést és buildet futtat, majd a `dist/` mappát publikálja.
