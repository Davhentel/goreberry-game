# VÉRBOGYÓ: Vidám Kis Mészárlás

A Kínzó-Táborból 500 szintes kampány, végtelen aréna és napi kihívás indítható. A játék magyar nyelvű és a böngészőben menti a haladást.

A katalógus **104 fegyvert és 100 felszerelést (204 játékbeli tárgyat)** tartalmaz. A fegyverek között 21 Gyakori, 26 Ritka, 26 Epikus, 20 Legendás és 11 Ultimátum található; a Kezelőpult gyorsgombja mind a 11 Ultimátum fegyvert hozzáadhatja a táskához.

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
- Az Esc és a szünetgomb megállítja a harcot. Innen is eléred a Kezelőpult és a Beállítások panelt.
- A hullámok között képességet választhatsz. A **Következő szint** gombbal ugyanazt a futamot folytatod, a megmaradt ÉP-vel és a megszerzett képességekkel. A táborba visszatérve, újrakezdéskor és végleges halálkor a futam véget ér. Az egyes fázisokat a [fejlesztési terv](docs/CODEX_FAZISOK.md) részletezi.

A mentést a Beállításokban JSON-fájlként exportálhatod és betöltheted. A v2-es séma régebbi érvényes mentésekkel kompatibilis. A `verbogyo-save-write` Web Locks zárolás alatt a mentési művelet újraolvassa az aktuális állapotot, majd azt módosítja; a növekvő revíziószám (`rev`), íróazonosító (`writer`) és profilazonosító (`profile`) megakadályozza az új verziót futtató fülek egymásra írását, a `storage` esemény pedig szinkronizálja a megnyitott lapokat. A `verbogyo_save_guard` védett biztonsági példány véd a régi, revízió nélküli verzióból érkező felülírás ellen; az ilyen régi lapot zárd be és töltsd be az új verziót. A mentéshez korszerű, Web Locks API-t támogató böngésző szükséges; nélküle a mentési művelet elutasításra kerül.

A Kezelőpult fülön a **Minden törlése** két megerősítés után eltávolítja a játék saját `verbogyo` kulcsát, a `verbogyo_save_guard` kulcsba pedig nagyobb revíziójú üres profilt ír, hogy a korábbi lap ne hozhassa vissza a törölt haladást. A törlés nem érinti a más alkalmazásokhoz tartozó kulcsokat, a korábban letöltött mentésfájlokat vagy a karantént. Ismeretlen vagy sérült aktív mentés vagy biztonsági példány esetén az írás zárolva marad, az eredeti nyers adat exportálható, és lehetőség szerint a `verbogyo_save_quarantine` kulcsban is megőrződik. A jelenlévő hibás v2 mezők nem normalizálódnak csendben. A helyreállító ablak külön mutatja az aktív és a védett példány állapotát, és mindkét nyers példányt, illetve a korábbi karantént összefogó JSON-csomagot exportál. Az ép példány helyreállítása és a tiszta profil indítása külön jóváhagyással történik. Import, törlés és helyreállítás előtt az eredeti példányok tartós megőrzése és írási próba szükséges; a megszakadt tranzakció jelzője blokkolja a további mentést a sikeres helyreállításig. A várakozó törlést Mégse/Esc megszakítja, a tényleges commit nem vonható vissza. A profilváltás lezárja a régi futamot és eldobja a korábbi profilhoz tartozó képességeket, statisztikát és kijelöléseket; helyreállításkor a motor szünetel, a háttér vezérlői és a harci bemenetek zároltak. Normál kampányindításkor csak feloldott szint választható, a Kezelőpult pályaugrása külön művelet.

## Húsz világ, ötven fejezet

A szint gombjára koppintva a pályaválasztóban megjelenik az aktuális világ, a csapda és a főellenfél. A nyilak, a fejezetlista vagy a lenti képek segítségével válthatsz. A pályaképek előnézetek. A harcban a motor külön rajzolja a talajt, a vérnyomokat, az árnyékokat, a takarásban lévő szereplőket és a levegőben mozgó tárgyakat.

A 20 világ egyenként 10 szobát határoz meg, vagyis 200 alap szobából épül fel a skálázott 500 szintes kampány. Az ellenféllisták, csapdák és pályajellemzők világonként változnak; az akadályok fizikai elrendezése 10 újrahasznált sablont követ, nem 200 külön geometriai pályát.

| Szoba | Feladat és jutalom |
| --- | --- |
| 1–4. | Élj túl három hullámot, kerüld el a piros veszélyzónákat! |
| 5. | Győzd le a kisfőellenfelet! A jutalom a maximális ÉP 35%-ának visszatöltése és legalább Ritka képesség. |
| 6–8. | Négy káoszhullám, sűrűbb csapdákkal. |
| 9. | Az elit ellenfelek legyőzése után a Vér-Oltár Epikus vagy Legendás képességet kínál. |
| 10. | A főellenfél fázisváltáskor körbelő. A 200. szinten Süti-Sátánnak három fázisa van; az 500. szintet a háromfázisú pokoli Süti-Sátán zárja a tróntermében. |

Ha a kisfőellenfél vagy a főellenfél szobájában nem veszítesz ÉP-t ellenség vagy csapda miatt, a győzelmi képernyőn megnyílik a Bűnös Kereskedő portálja. Az Ördög Alkuja Legendás vagy Ultimátum képességet ad. Az alku és az oltár ára egyaránt a maximális ÉP 25%-a a futam hátralévő részére. A **Következő szint** gombbal kihagyhatod az ajánlatot. A végső 500. kampányszint és a napi kihívás 10. szobája után nincs alku, mert a futam nem folytatható. Az alap győzelmi jutalom 2 Lélekszilánk; a kétdarabos Csont-Király szett +20%-ot ad, és a tört rész a futam következő szobájára átvihető. A pályaválasztó új futamra, a harci szünetmenü az aktuális futamra mutatja a jóváírandó egész értéket.

- **Normál, 1–200. szint.** A húsz világ tízszobás fejezetekben követi egymást. A 201. és 401. szinten a világsorrend elölről indul.
- **Rémlátomás, 201–350. szint.** Minden ellenfél robbanó halált, fagyasztó aurát vagy pajzsot kap. Az Ultimátum fegyver esélye ölésenként 2%-ról 4%-ra nő. A kártyasorsolásban is kétszeres az Ultimátum súlya.
- **Pokoli Húsdaráló, 351–500. szint.** Dupla kisfőellenfél, háromfázisú főellenfelek és exponenciálisan növekvő ellenséges ÉP és sebzés.

A piros hordók láncban robbannak, 350% TÁM sebzést okoznak és kábítanak. A zöld tartályból kifolyó sav hat másodpercig gyengíti az ellenfeleket, akik a tócsában 50%-kal több sebzést kapnak. A padlókapcsolóra lépve öt sor penge söpör végig a szobán.

Három másodpercen belüli újabb ölés folytatja a vérkombót. Három öléstől +15% támadási sebesség és +20% Aranyfog jár. A **Boncolási jelentésben** lenyithatod a fegyverek, képességek és evolúciók sebzésbontását. A legyőzött kisfőellenfeleket és főellenfeleket külön sor mutatja; az összes legyőzött ellenfél száma mindkettőt tartalmazza. A becsült kifolyt vér minden eseménynél az akkor aktív Brutalitás szerint adódik hozzá: **Cuki 0,25×** (a képernyőn konfetti jelzi a találatot), **Brutális 1×**, **Polgárpukkasztó Max 2,2×**. Egy futam közbeni beállításváltás nem írja át a már összegyűlt becslést.

### Extra módok

- **Végtelen Mészárszék.** Minden hullám után választhatsz a még fejleszthető képességekből. Tíz hullámonként változik a világ. A mentés megőrzi a legtöbb teljesített hullámot és a legjobb egy másodperc alatt kiosztott sebzést.
- **Napi Kínzó-Kihívás.** A helyi naptári nap határozza meg a világot és a módosítót. Légy résen, mert gyorsabb ellenfelek, sűrűbb csapdák, több ellenséges ÉP vagy gyorsabb lövedékek várnak. Mind a tíz szobáért külön-külön két Vérgyémánt jár. A napi rekordot külön mentjük a kampánytól. Éjfél után a nyitva hagyott tábor kijelzése is automatikusan az új napra vált.

## A kilenc játszható hős

A **Karakter** fülön koppints egy portréra. A nyilakkal négy nézet között válthatsz. A **Bónuszokkal** gomb a felszerelésed és az adottságaid hatását is beleszámítja az értékekbe. Fektetett telefonon a jobb oldali adatlap külön görgethető.

Piroska kezdettől játszható. Egy új hős 1000 Aranyfogért vagy 10 Vérgyémántért oldható fel. A vásárlással rögtön ki is választod. Kipróbáláshoz a **Kezelőpult** fülön az összes hőst egyszerre feloldhatod.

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

A harctér alján látod a képesség állapotát. A szünet és a kártyaválasztás idejére a visszaszámlálás is megáll. A harctér utolsó képkockája megmarad, és csak átméretezéskor, beállításváltozáskor vagy folytatáskor frissül. A 60 Hz-es fizika minden képfrissítési módban azonos. A Beállításokban a **60 FPS (Ajánlott)** megjelenítés csak új fizikai lépés vagy szükséges frissítés esetén rajzol, a **120 FPS (Interpolált)** a mozgást vizuálisan köztes képkockákkal simítja, a **Korlátlan** a rendelkezésre álló képkockasebességgel rajzol. A **Magas (Natív)**, **Közepes (0,8×)** és **Takarékos (0,6×)** grafikai felbontás csak a Canvas képpontméretét módosítja; a találati terület, HTML HUD és az irányítás változatlan.

Ha az ingyenes feltámadások (Halhatatlan Düh, Második Esély) elfogytak vagy nem érhetők el, futamonként egyszer **15 Vérgyémántért** visszatérhetsz 50% ÉP-vel (felfelé kerekítve) és 2,5 mp sebezhetetlenséggel. A levonás a friss egyenleg ellenőrzése után történik, a harc csak sikeres mentéskor folytatódik. A lehetőség nem újul meg a következő szobában; elutasítás, elégtelen egyenleg vagy sikertelen mentés esetén a Boncolási jelentés következik.

### Harci animációk

Figyeld a fegyvert és a talajon megjelenő jelzést. A lövész ágyúja felfúvódik, az ugró leguggol, a lézerszem felizzik. Az ugró a felkészüléskor rögzíti a célpontot, így még a földet érés előtt kiléphetsz a körből. Ha a levegőben elkábítod, a becsapódás is késik.

A kétfázisú ellenfelek fél életerőnél, a háromfázisúak 66 és 33 százaléknál váltanak alakot. Az átalakulás rövid idejére védettek. Az új aurával egyező színű lövedékek körben indulnak el, az átalakulás végén.

Mind a kilenc hősnek saját haláljelenete van; az azonnali futamlezárásnál a Boncolási jelentés közvetlenül megjelenik. A **Beállítások** alatt kikapcsolhatod a képernyőrázást. A legalacsonyabb brutalitási szinten az ellenfelekből színes konfetti repül ki.

### Hang és zene

A játék teljes hangja külső hangfájlok nélkül, Web Audio API-val készül. A 104 fegyverhez 12 hangcsalád tartozik; 10 ellenséges támadáscsalád és 20 csapda kap külön előrejelző/aktiválási hangot. A 64 aktív forrásra korlátozott, prioritásos keverő a veszélyjelzést, védekezést és fontos jutalmakat kiemeli a kisebb effektek közül. A három 8 ütemes zenei kör szünetben vagy háttérbe kerüléskor elcsendesül, a képességválasztóban lehalkul. A Beállításokban külön zene- és effekthangerő, főnémítás és próbahang van; ha a böngésző blokkolja a hangot, a **Hang folytatása** gombbal engedélyezheted újra. A sikeres gazdasági művelet hangja csak a ténylegesen alkalmazott, mentett változást jelzi.

## Képességek és evolúciók

A 100 képességből választásonként három különböző kártyát kapsz, amíg van elegendő fejleszthető képesség. A **Kezdő Lökés** adottság a futam első hulláma előtt is ad egy választást. A **Futam képességei** lista szünetben és az eredményjelzőn mutatja az aktív hatásokat.

| Ritkaság | Alapesély | Mázlista Hulla 1. szint | Mázlista Hulla 5. szint | Legmagasabb képességszint |
| --- | ---: | ---: | ---: | ---: |
| Gyakori | 44% | 39% | 34% | 5 |
| Ritka | 30% | 32% | 34% | 5 |
| Epikus | 16% | 17% | 18% | 3 |
| Legendás | 8% | 9% | 10% | 3 |
| Ultimátum | 2% | 3% | 4% | 2 |

Az adottság első szintje átcsoportosít 5 százalékpontot a Gyakoriból a jobb ritkaságokhoz; a további négy szint egyenként 1,25 pontot ad át. A Rémlátomás ezen felül megduplázza az Ultimátum súlyát a Gyakori rovására. A súlyok összege 100%. Ha egy ritkaság elfogyott, a többi megtartja egymáshoz viszonyított súlyát. A Mázlista Hulla a tárgyzsákmány sorsolásánál is számít: szintenként az alapesély további 12%-ával növeli a Ritka, Epikus, Legendás és Ultimátum tárgyak súlyát (5. szinten 1,60×). A Gyakori súlya nem változik. Nem növeli a győzelemért járó Lélekszilánkot. A harci zsákmány csak még átadható (999 alatti készletű) tárgyból sorsol; telt ritkaság esetén Aranyfog és Lélekszilánk jár a valuták 1 milliárdos plafonjáig. A jelentés a ténylegesen jóváírt jutalmakat mutatja. A bolti valutaváltás csak akkor von le forrásvalutát, ha a teljes célösszeg elfér a plafon alatt vagy pontosan a plafonon.

- A kártya a következő szint teljes értékét mutatja. A bónusz szintenként azonos lépéssel nő. A számokat és a magyar leírásokat a [képességlista](src/data/skills100.ts) tartalmazza. A Mesterlövész-Átütésnél az előre kilőtt lövedékek minden ellenfélen átmennek, és szintenként +40%/+80%/+120% sebzést okoznak; az oszlopok továbbra is fedezéket nyújtanak. A megjelenített százalékos statisztikák egységesen magyar tizedesvesszőt és legfeljebb egy tizedesjegyet használnak (a harci értékek nem kerekítődnek át).
- Ha egy [titkos páros](src/data/evolutions15.ts) mindkét tagja elérte a legmagasabb szintet, a következő választásnál lila-arany **EVOLÚCIÓ** kártya jelenik meg. A két alap hatása megmarad. Egy evolúciót egyszer vehetsz fel.
- Választásonként egy újrasorsolásra van lehetőség. Kampányban és napi módban az ár a fejezeten belüli szoba (1–10) sorszámának százszorosa Aranyfogban. A Végtelen Mészárszékben az ár 100 Aranyfog szorozva az utoljára teljesített hullámmal, legalább 100 és legfeljebb 50 000 Aranyfog. A vérrel fizetett változat ára az aktuális ÉP 15%-a, egészre felfelé kerekítve. Legalább 1 ÉP-nek maradnia kell. Az újrasorsolás megtartja az evolúciókat.
- A **Kezelőpult** fül **Képességek** és **Evolúciók** listáiban névre kereshetsz. Minden kattintás egy szintet ad, az evolúciók előfeltétel nélkül kipróbálhatók. A táborból hozzáadott hatás a következő futamban, szünetben hozzáadva a jelenlegi futamban érvényes.

## Grafikai állományok

A 24 eredeti JPEG a [grafikai atlaszban](docs/art-bible/README.md) található. Újraszeletelés Python 3.12-vel, virtuális környezetben:

```sh
python3 -m pip install -r scripts/requirements.txt
npm run assets
```

A kimenet a `public/assets/` mappába kerül. Az ikonok számozása a lapok sorrendjét követi. A specifikáció szerinti azonosítókat a `src/graphics/IconRegistry.tsx` rendeli hozzájuk.

A 208 tárgyrajz (204 játékbeli tárgyhoz rendelt és 4 további forrásrajz) 192×192 képpontos, valódi átlátszó hátterű, élsimított PNG; a kontúrmaszkok a forráslapokhoz tartoznak, nem a játékbeli tárgyazonosítókhoz. A színes kártyakeretet és a ritkaságot a felület rajzolja. Csak a tárgyképek a `python scripts/slice_assets.py --gear`, csak a menüképek a `python scripts/slice_assets.py --ui` paranccsal állíthatók elő. A Bonc-Napló eredeti főellenfél-portréi és feloldás előtti sziluettjei külön állományok a harci kivágástól. A lézersugarakat a harci motor a támadási állapot alapján rajzolja, nem a harci portré részeként.

A menü háttere aránytartó, a logó áttetsző, két-két WebP méretben érhető el (a régi JPEG/PNG tartalékként megmarad). A Karakter panel választórácsa a kilenc 144 képpontos WebP miniatűrt jeleníti meg PNG tartalékkal; a kiválasztott nagy portré és a négy teljes felbontású hősnézet veszteségmentes WebP. A 208 tárgyrajz is veszteségmentes WebP, a 20 biomelőnézet q90 WebP; az eredeti PNG-k és harci főellenfél-maszkok megmaradnak. A spotlámpa a főmenü reszponzív táborhátterét használja, a régi JPEG csak tartalék. A képek URL-jén tartalomverzió segít a gyorsítótár frissítésében. A származtatott WebP-k és miniatűrök a `python scripts/slice_assets.py --webp` paranccsal frissíthetők az eredeti kivágások változtatása nélkül. A Vidám Óvoda, a Sav-Mocsár és Süti-Sátán Trónterme külön padló- és kellékrétegeket kapott, a veszélyzónák sötét-világos kontúrral jelzik a valódi találati területet. A Végtelen Mészárszékben a biom első szobájának akadálysablonja az adott tíz hullám alatt változatlan.

A három Vér-Láda nyitott és zárt rajza, valamint a tizenöt evolúció önálló emblémája SVG-ből készül. A másodlagos ellenfelek színváltozata és jelvénye a harctéren és a Bonc-Naplóban ugyanabból a meghatározásból származik.

A kis fektetett mobilnézet fő vezérlői legalább 44×44 képpontosak. A valutagomb érintésre megmutatja a pontos egyenleget, a Táska és a Kezelőpult keresése ékezetfüggetlen. A 21:9-es kijelzőn a menüsor nyolc egyforma oszlopa teljes felirattal jelenik meg, a harctér magassága rögzített logikai egységben marad, a szélesség a képaránnyal nő.

## Ellenőrzés és közzététel

Az `npm test` a kilenc hőst, a sorsolási esélyeket, a szinthatárokat, a 15 evolúciós párt, a fizetést, az 500 szint adatait, a 40 főellenfél támadásait, a csapdákat és a harci hatásokat ellenőrzi.

```sh
npm test
npx tsc --noEmit
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

A futó előnézet ellen másik terminálban indítható a böngészős próba. Elkülönített Chromium-munkamenetben ellenőrzi a menüket, a hősök 36 nézetét, a feloldást mindkét pénznemmel, az irányítást, a harcot, a Kezelőpult funkcióit, a mentést és a törlést.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/smoke.py
python3 tests/worlds.py
python3 tests/visual_fix_browser.py
python3 tests/phase6_browser.py
```

Ha a rendszerben már van `chromium`, a böngésző telepítése kihagyható. Másik kiszolgáló használatához az `URL` változóban add meg a teljes címet a `/goreberry-game/` végződéssel.

A `.github/workflows/check.yml` a `main` ágra szánt PR-okon típusellenőrzést, egységteszteket, buildet, valamint Chromium és WebKit regressziós ellenőrzéseket futtat. A napi kihívás 10. szobájánál a böngészőteszt megvárja az előző jelentés leválását; a hibaképek megőrzése egy nap.

A GitHubon a **Settings → Pages → Build and deployment → Source** beállítás legyen **GitHub Actions**. A `.github/workflows/deploy.yml` minden `main` ágra küldött változtatásnál típusellenőrzést, egységteszteket és buildet futtat, majd a `dist/` mappát publikálja.

### Mentésbiztonsági és fókuszregressziók

A fejlesztői szerveren (`npm run dev -- --host 127.0.0.1 --port 4173`) a
`python tests/save_focus_browser.py` ellenőrzi a közös helyi mentést két
független böngészőlapon, a tényleges harci jutalom útvonalát, a nyers mentés
karanténját/exportját, valamint a normál panelek, a törlési ablak, a szünet és a
képességválasztó billentyűfókuszát. A PR-ellenőrzés Chromiumban és WebKitben fut;
sikertelenségnél legfeljebb egy napig őrzi meg a szintetikus teszt képernyőképeit.

**E1 vészjavítás regressziói:** `tests/e1-recovery.test.mjs`, `tests/save-validation.test.mjs` és a `tests/e1_{profile,reset,recovery,validation,modal}_browser.py` próbák elkülönített szintetikus profilokon ellenőrzik a profilhatárt, zárolás megszakítását, fault-injection visszagörgetést, kétpéldányos exportot, v2 mezővalidációt és modális harci bemeneti kaput. A PR CI Chromiumon és WebKiten futtatja ezeket.

### E2 gazdasági és futamvégi védelem
A gazdasági műveletek eredménye megkülönbözteti a mentést és a tényleges alkalmazást. A függő gombok nem indíthatók újra, elavult ár/állapot esetén új kattintás szükséges. A párhuzamos levétel és affix-feloldás nem kapcsol vissza felszerelést vagy fizetős zárolást. A kézi szétszedés és a Bonc-Napló mérföldkő csak teljes jóváíráskor fogyasztja a kijelölt tárgyat vagy jogosultságot; a plafonnál később újrapróbálható. A Bolt teljes készletet jelez, az előnézet külön mutatja az alapjutalmat és a befogadható összeget.

A Kampány, Napi Kínzó-Kihívás és Végtelen Mészárszék első lépése közös zárolt tárolópróba. A futamvégi mentési hiba megtartja az eredményt a megnyitott futamban. A **Mentés újrapróbálása** gomb ugyanazt az egyedi nyugtát használja, ezért nincs dupla jutalom, a következő szint csak sikeres mentés után választható. A v2 mentés opcionális `runCommits` mezője tárolja az egyszeri jóváírásokat, régi v2 mentésnél ez üres; profilváltáskor új nyugtateret használunk. Ha a mentés még függőben van, ne zárd be a lapot: az eredmény memóriában marad, amíg újrapróbálod vagy kifejezetten elveted.

A célzott E2 Node- és Chromium/WebKit-próbákat a PR CI futtatja, az E1 próbák megőrzésével.

### E6 mentési mikro-batch

Az egy képkockára eső ölésnapló- és zsákmány-bejegyzéseket a játék egy Web Locks tranzakcióba csoportosítja, a friss mentési állapot és az összes plafon ellenőrzésével. A művelet a futam eredeti profiljához kötött, a szobaváltás, szünetből visszatérés és rendes kilépés megvárja a köteg mentését. A sikertelen köteg a megnyitott futamban újrapróbálható; azonnali lapbezárás vagy összeomlás esetén az aszinkron mentés befejeződése nem garantálható.
