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
- Az első két hullám után képességet választhatsz. A **Következő szint** gombbal ugyanazt a futamot folytatod, a megmaradt ÉP-vel és a megszerzett képességekkel. A táborba visszatérve, újrakezdéskor és halálkor a futam véget ér. Az egyes fázisokat a [fejlesztési terv](docs/CODEX_FAZISOK.md) részletezi.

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

## Képességek és evolúciók

A 100 képességből választásonként három különböző kártyát kapsz, amíg van elegendő fejleszthető képesség. A **Kezdő Lökés** talent a futam első hulláma előtt is ad egy választást. A **Futam képességei** lista szünetben és az eredményjelzőn mutatja az aktív hatásokat.

| Ritkaság | Alapesély | Mázlista Hullával | Legmagasabb szint |
| --- | ---: | ---: | ---: |
| Gyakori | 44% | 39% | 5 |
| Ritka | 30% | 32% | 5 |
| Epikus | 16% | 17% | 3 |
| Legendás | 8% | 9% | 3 |
| Ultimátum | 2% | 3% | 2 |

A sorsoló először a ritkaságot választja ki, majd azon belül egyenlő eséllyel húz a még fejleszthető képességek közül. Ha egy ritkaság elfogyott, a többi megtartja egymáshoz viszonyított súlyát. A Mázlista Hulla korábbi győzelmi jutalma is megmarad.

- A kártya a következő szint teljes értékét mutatja. A bónusz szintenként azonos lépéssel nő. A számokat és a magyar leírásokat a [képességlista](src/data/skills100.ts) tartalmazza.
- Ha egy [titkos páros](src/data/evolutions15.ts) mindkét tagja elérte a legmagasabb szintet, a következő választásnál lila-arany **EVOLÚCIÓ** kártya jelenik meg. A két alap hatása megmarad. Egy evolúciót egyszer vehetsz fel.
- Választásonként egy újrasorsolásra van lehetőség. Az ár a szoba sorszámának százszorosa Aranyfogban, vagy az aktuális ÉP 15%-a egészre felfelé kerekítve. Legalább 1 ÉP-nek maradnia kell. Az újrasorsolás megtartja az evolúciókat.
- Az **Admin** fül **Képességek** és **Evolúciók** listáiban névre kereshetsz. Minden kattintás egy szintet ad, az evolúciók előfeltétel nélkül kipróbálhatók. A táborból hozzáadott hatás a következő futamban, szünetben hozzáadva a jelenlegi futamban érvényes.

## Grafikai állományok

A 24 eredeti JPEG a [grafikai atlaszban](docs/art-bible/README.md) található. Újraszeletelés Python 3.12-vel, virtuális környezetben:

```sh
python3 -m pip install -r scripts/requirements.txt
npm run assets
```

A kimenet a `public/assets/` mappába kerül. Az ikonok számozása a lapok sorrendjét követi. A specifikáció szerinti azonosítókat a `src/graphics/IconRegistry.tsx` rendeli hozzájuk.

## Ellenőrzés és közzététel

Az `npm test` a kilenc hőst, a sorsolási esélyeket, a szinthatárokat, a 15 evolúciós párt, a fizetést és a harci hatásokat ellenőrzi.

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
