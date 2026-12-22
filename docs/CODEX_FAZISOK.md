# VÉRBOGYÓ – 6 FÁZISOS CODEX PROMPT-SOROZAT

Az alábbi eredeti fejlesztési fázisok a projekt történeti felépítését rögzítik, az E1–E6 javításokkal összehangolva. Meglévő játék fejlesztésekor a `SPEC.md` és az `AGENTS.md` az irányadó; ne indítsd újra a korábban elkészült fázisokat, ne módosíts stabil azonosítót, és csak zöld teljes ellenőrzés után egyesítsd a célzott PR-t.

---

## 1. FÁZIS – Projekt váz, Sprite-szeletelő, GitHub Pages, 60 FPS Motor, Magyar Főmenü & Admin Panel + RESET

```text
Olvasd el az `AGENTS.md`, a `docs/art-bible/README.md` és a `SPEC.md` 1., 2., 3. és 12. fejezetét.
Építsd fel a VÉRBOGYÓ: Vidám Kis Mészárlás játék 1. fázisát 100%-ban magyar nyelven a `goreberry-game` GitHub repóban:

1. Inicializálj egy Vite + React + TypeScript + Tailwind CSS projektet a repó gyökerében.
   - FONTOS: A GitHub repó neve `goreberry-game`, ezért a `vite.config.ts`-ben a `base` értéke KÖTELEZŐEN `'/goreberry-game/'` legyen, hogy GitHub Pages-en minden asset (`public/assets/...`) hiba nélkül betöltődjön!
   - Hozz létre egy `.github/workflows/deploy.yml` fájlt, amely minden `main` push után automatikusan futtatja a típusellenőrzést és az `npm test` egységteszteket, siker esetén buildeli a projektet és publikálja GitHub Pages-re (`actions/upload-pages-artifact` + `actions/deploy-pages`).
2. Írj egy `scripts/slice_assets.py` (Python + Pillow) szkriptet és FUTTASD IS LE a sandboxban:
   - Szeletelje ki a `docs/art-bible/` mappában lévő 24 db `.jpg` grafikai lapból a karaktereket (4 nézetben), a 20 pályát, a 32 ellenséget, a 20 Főbosst, a 104 fegyverikont és a 104 felszerelés/kincs ikont a `public/assets/` almappáiba (`characters/`, `biomes/`, `enemies/`, `bosses/`, `weapons/`, `armors/`, `ui/`).
   - A világos stúdióhátterű karaktereknél (`karakterek_1..3.jpg`) és ellenségeknél (`ellensegek_1..2.jpg`) chroma-key + él-simítással tegye átlátszóvá a hátteret PNG formátumban.
   - A `fomenu.jpg` referencia alapján előállított reszponzív táborháttér (`camp-1360.webp`, `camp-2048.webp`) JPEG tartalékkal töltődik be.
3. Építsd meg a fix 60 Hz fizikájú Canvas 2D játékmotort (`src/engine/`):
   - `GameLoop.ts`, `ObjectPool.ts` (előre allokált poolok: PlayerProjectiles 600, EnemyProjectiles 600, Particles 1500, FloatingTexts 200, Pickups 300), `DecalCanvas.ts` (tartós vérréteg a padlón).
   - Irányítás: Archero Automata mód (WASD/nyilak vagy érintőképernyős virtuális joystick; megálláskor automata lövés a legközelebbi ellenre) ÉS váltható Kétkaros (Twin-Stick) egércélzás mód.
   - Készíts egy azonnal kipróbálható teszt harci szobát.
4. Építsd meg a verziózott `localStorage` állapotkezelőt (`src/store/gameStore.ts`), amely tárolja a valutákat (Aranyfog, Vérgyémánt, Lélekszilánk), karaktereket, táskát, talenteket, feloldott pályákat (1-500), Bonc-Naplót és beállításokat.
5. Készítsd el a `fomenu.jpg` elrendezésére épülő, 100%-ban magyar nyelvű Főmenüt („A Kínzó-Tábor”) alsó navigációval (`JÁTÉK`, `KARAKTER`, `TÁSKA`, `ADOTTSÁGOK`, `KÍNZÓ-KOVÁCS`, `BOLT`, `BONC-NAPLÓ`, `KEZELŐPULT`), a működő Beállítások panelt (Brutalitás szintek, képernyőrázás, irányítás, FPS, JSON Export/Import), valamint a teljes **KEZELŐPULT FÜLET** (valuta gombok, feloldók, Tárgy/Skill Spawner váz, Pályaugró 1-500, Isten Mód, One-Hit Kill, 3x/10x sebesség, plusz a **NAGY PIROS `☢️ MINDEN TÖRLÉSE (TELJES RESET)`** gomb dupla megerősítő ablakkal, ami végleg törli a játék saját `verbogyo` aktív kulcsát, a `verbogyo_save_guard` kulcsba nagyobb revíziószámú üres profilt ír, majd újraindítja a játékot; más eredettárkulcs, a karantén és korábbi exportok érintetlenek).
5. **Reszponzív Fektetett (`Landscape`) Elrendezés (`100dvh` / `h-dvh`):**
   - Használj `h-dvh w-screen overflow-hidden select-none touch-none` konténert a játék nézetnél, hogy mobil böngészőben (Chrome/Safari) se csússzon el a címsor vagy az alsó sáv miatt.
   - Fektetett mobilnézetben (alacsonyabb képernyőmagasság, pl. `max-h-[520px]` vagy `orientation: landscape` + touch/keskeny magasság) a menük, a `TÁSKA`, a `KARAKTER`, a `KOVÁCS`, a `BOLT` és a `SkillDraftModal` kártyaválasztó kompakttá, görgethető/rácsos fektetett kártya-elrendezésre váltson, hogy semmilyen gomb (pl. `MÉSZÁRLÁS INDÍTÁSA`, `ÚJRASORSOLÁS`, `FELSZERELÉS`, `TELJES RESET`) ne lógjon ki a képernyőről.
   - Ha valaki telefonon álló (`portrait`) módban nyitja meg a játékot, jelenjen meg egy diszkrét, egy koppintással elrejthető ajánlás: *„Fordítsd el a telefont fektetett állásba a legjobb harci élményért!”* (de állóban is maradjon használható).
6. **Kétkezes Érintőképernyős Irányítás Fektetett Módban (`src/engine/TouchControls.ts`):**
   - **Bal hüvelykujj (Mozgás):** Dinamikus / lebegő virtuális analóg joystick a képernyő bal felében bárhol megérintve (`pointerdown` / `pointermove` / `pointerup`), deadzone-nal és finom vizuális gyűrűvel.
   - **Jobb hüvelykujj (Célzás / Speciális / Pause):**
     - `Archero Automata` módban: a bal karral mozogsz, megálláskor automatikusan lő a legközelebbi célpontra, a jobb oldalon pedig legyen egy gyors **Kitérés / Dash** (ha van) és egy **Szünet / Kezelőpult** gomb.
     - `Kétkaros (Twin-Stick)` módban: a képernyő jobb felében bárhol húzva működjön a jobb analóg célzókar, amely mutatja a célzási irányt.
   - A `touch-action: none` és `user-select: none` legyen beállítva a Canvas és a vezérlőkörnyezet körül, hogy hosszan nyomva ne hozza elő a böngésző helyi menüjét vagy szövegkijelölését.

Futtasd az `npm test`, `npx tsc --noEmit` és `npm run build` parancsokat, és csak 0 hibával zárd le a PR-t!\
```

---

## 2. FÁZIS – Mind a 9 Játszható Karakter (4 Szögből, Kivágott Sprite-okkal, Animációkkal, VFX-szel)

```text
Olvasd el az `AGENTS.md` és a `SPEC.md` 4. fejezetét.
Implementáld mind a 9 magyar játszható karaktert (Piroska, Bömbölő Béla, Csontrágó Csabi, Hentes Huba, Kacagó Kíra, Tűpárna Tibi, Nekro-Nóri, Vérfarkas Vilmos, Pestis Pál) 100% magyarul:

1. Hozd létre a `src/data/characters.ts` és `src/graphics/SpriteRenderer.ts` modulokat a `public/assets/characters/` mappába kivágott 4 szöges (`Elölnézet`, `Oldalnézet`, `Hátulnézet`, `Akciópóz`) PNG sprite-ok használatával (procedurális rajzolási fallbackkel, ha bármi hiányozna).
2. Implementáld a squash-and-stretch mozgás- és lövésanimációkat, irány szerinti nézetváltást/tükrözést, találat-villanást és mind a 9 karakter egyedi, fekete humorú **Morbid Halál** effektjét.
3. Kösd be mind a 9 karakter VALÓDI egyedi harci passzívját és VFX-ét a Canvas motorba (Napalm-muffin, Chi-tenyérrobbanás, Átkozott Totem, Vérszomj + forgószél, Kitérés utáni 300% Kritikus Vérzés, Osztódó csontnyíl, Csontváz-nyulak + Hullarobbantás, Bestia-átváltozás, Pestis-stack + szellem-százlábú).
4. A Főmenü közepén élő animációval álljon a kiválasztott karakter, a `KARAKTER` fülön pedig lehessen 4 irányba forgatni őket, megnézni minden magyar statisztikájukat (ÉP, TÁM, Kritikus Esély, stb.), és feloldani őket Aranyfogért / Vérgyémántért (vagy a Kezelőpultról).

Futtasd az `npm test`, `npx tsc --noEmit` és `npm run build` parancsokat, 0 hibával!
```

---

## 3. FÁZIS – Mind a 100 Roguelite Képesség, a 15 Titkos Evolúció, Százalékos Sorsoló & Vér-Újrasorsolás

```text
Olvasd el az `AGENTS.md` és a `SPEC.md` 9. és 10. fejezetét.
Implementáld a teljes futam közbeni roguelite képességrendszert rövidítések nélkül, 100% magyarul:

1. Hozd létre a `src/data/skills100.ts` fájlt MIND A 100 magyar képességgel (1-30 Gyakori, 31-55 Ritka, 56-75 Epikus, 76-90 Legendás, 91-100 Ultimátum), pontosan a `SPEC.md`-ben megadott nevekkel, max stack limitekkel és stack-bónusz képletekkel.
2. Hozd létre a `src/data/evolutions15.ts` fájlt MIND A 15 titkos Képesség-Evolúcióval és pontos maxolt pár-feltételekkel.
3. Építsd meg a `src/engine/SkillSystem.ts` és `src/components/SkillDraftModal.tsx` komponenseket:
   - Pontos százalékos sorsolás: Gyakori 44%, Ritka 30%, Epikus 16%, Legendás 8%, Ultimátum 2% (a Mázlista Hulla talent módosítójával).
   - Stackelés működjön (`Lv 1 → Lv 2...`), és ha egy Evolúció mindkét alap-skillje max szintű, a következő választásnál garantáltan jelenjen meg a lila-arany **EVOLÚCIÓ** kártya.
   - Egyszeri **Újrasorsolás (Reroll)** választásonként két opcióval: **Aranyfog** (`100 × aktuális szoba`) VAGY **Vér-Újrasorsolás** (`15% aktuális ÉP feláldozása`).
4. Kösd be MIND A 100 skill és MIND A 15 evolúció valódi harci logikáját és VFX-ét az `ObjectPool` használatával (keringő bárdok/gömbök, láncvillám, fekete lyuk, klónok, nyaktiló-eső, nukleáris plüssbomba, időfagyasztás, szivárvány halálsugár, gore-nova láncreakció stb.).
5. Kösd be a Kezelőpult fülön a kereshető „Képesség-generátor” listát (1 kattintással hozzáadható bármelyik a 100 skillből vagy 15 evolúcióból).

Futtasd az `npm test`, `npx tsc --noEmit` és `npm run build` parancsokat, 0 hibával!
```

---

## 4. FÁZIS – 20 Egyedi Világ (500 Szintig), 60+ Ellenség, 20 Mini-Boss, 20 Főboss, Végtelen Mészárszék & Extrák

```text
Olvasd el az `AGENTS.md` és a `SPEC.md` 8. és 11. fejezetét.
Építsd meg a VÉRBOGYÓ: Vidám Kis Mészárlás játék 4. fázisát 100%-ban magyar nyelven a `goreberry-game` repóban:

1. **VALÓDI 2.5D TÉRHATÁSÚ ARÉNÁK (NE LAPOS KÉPHÁTTÉR LEGYEN!):**
   - A `docs/art-bible/palyak_1_10.jpg` és `palyak_11_20.jpg` (és a belőlük kivágott `public/assets/biomes/`) képeket használd kártya-előnézetként a pályaválasztóban, illetve szín- és hangulat-referenciaként, DE a harci pályát **rétegzett 2.5D térként** építsd fel a Canvas 2D motorban (Archero 2 feeling):
     - Rétegezés: textúrázott/mintás padló → tartós vérréteg (`DecalCanvas`) → lágy ovális talajárnyék minden entitás és tárgy alatt → **Y-koordináta szerinti mélység-rendezés (Y-sorting)**, hogy a karakterek, ellenségek, 2.5D-s magasított falak, oszlopok, dobozok és hordók természetesen takarják egymást → felső fény/füst/részecske réteg.
     - Legyen `z` (magasság) koordináta az ugró ellenségeknek, a levegőben repülő lövedékeknek és a fentről lecsapó csapdáknak (jégcsap, meteor-muffin, fényoszlop, nyaktiló), amelyeknél a talajon előre látható növekvő árnyék/piros célkör jelzi a becsapódást.
     - Finom dinamikus kamerakövetés, perem-árnyékolás és minden világhoz egyedi fény-/atmoszféra-effekt (pl. lebegő spórák, konfetti, pernye, hó, savgőz).

2. **20 EGYEDI VILÁG, ELLENSÉGEK ÉS BOSSOK (`src/data/biomes20.ts`, `src/data/enemies.ts`):**
   - Implementáld mind a 20 világot (1. Vattacukor Mészárszék → 20. Süti-Sátán Trónterme) a saját 10 szobás szerkezetével:
     - 1–4. szoba: alap + csapda hullámok
     - **5. szoba:** egyedi **Mini-Boss** (piros telegraph zónákkal, garantált +35% ÉP és Ritka+ skill)
     - 6–8. szoba: káosz-hullámok
     - 9. szoba: Elit Előszoba + opcionális **Vér-Oltár** (-25% Max ÉP-ért garantált Epikus/Legendás skill)
     - **10. szoba:** egyedi **Főboss** 2 fázissal (a 200. és az 500. szinten **SÜTI-SÁTÁN** 3 fázissal), belépéskor 1.2 mp-es rajzfilmes **VS Boss-bannerrel**.
   - Kösd be a `public/assets/enemies/` és `public/assets/bosses/` kivágott sprite-okat, plusz a maradék ellenségeket egyedi AI viselkedésekkel (közelharci, távolsági, robbanó, ugráló, föld alatti, mesterlövész, rántó).
   - Mind a 20 világ egyedi környezeti csapdája (húsdaráló lefolyó, legó-mező, defibrillátor-csempe, spórafelhő, fogorvosi fúró, csontkezek, lufi-akna, kombájn-pengék, sav-gejzír, kemence, porcelán-golyó, csatorna-áramlat, cukor-lézer, jégcsap, hullámvasút-kocsi, futóhomok, sokk-rács, láva-gejzír, fényoszlop, vérrúnák) **külön animált, működő entitás** legyen a pályán.

3. **500 SZINTES SKÁLÁZÁS:**
   - 1–200. szint: **NORMÁL** (1–20. világ).
   - 201–350. szint: **RÉMLÁTOMÁS** (sötétített torzított hangulat, minden ellenfél 1 mutáns affixszal: robbanó halál / fagyasztó aura / pajzsos, 2x jobb Ultimátum drop).
   - 351–500. szint: **POKOLI HÚSDARÁLÓ** (vérvörös apokalipszis hangulat, dupla Mini-Boss az 5. szobában, 3 fázisú Főbossok, agresszív exponenciális skálázás).

4. **INTERAKTÍV PÁLYAELEMEK ÉS EXTRA JÁTÉKMÓDOK:**
   - Minden szobában 2–4 szétlőhető **Dinamit-Vérhordó** (350% láncrobbanás + kábítás), **Savtartály** (6 mp páncéltörő savtócsa) és ráléphető **Húsdaráló Kapcsoló**.
   - **Vér-Kombó Számláló** (3x Fröccsen! → 10x Húsdaráló! → 25x Bűnügyi Helyszín! → 50x POLGÁRPUKKASZTÓ MÉSZÁRLÁS! + aktív bónuszok).
   - **Bűnös Kereskedő („Ördög Alkuja”)** titkos portál sérülés nélküli (No-Hit) Mini-Boss vagy Főboss harc után (-25% Max ÉP-ért Legendás/Ultimátum skill).
   - **Végtelen Mészárszék (Endless Arena)** és **Napi Kínzó-Kihívások (Mutátorok)** módok a JÁTÉK menüből, rekordmentéssel.

5. **KÖTELEZŐ MEGKÖTÉSEK:**
   - 100% magyar nyelvű UI, `vite.config.ts` `base: '/goreberry-game/'` érintetlen marad, `ObjectPool` használata minden lövedékhez/részecskéhez, és a fektetett (`landscape`) mobilnézet + kétkezes érintővezérlés továbbra is hibátlanul működjön.

Futtasd az `npm test`, `npx tsc --noEmit` és `npm run build` parancsokat, és csak 0 hibával zárd le a PR-t!
```

---

## 5. FÁZIS – 104 Magyar Fegyver, 100 Felszerelés, 6 Szett, Kínzó-Kovács, Bolt, 12 Talent & Bonc-Napló

```text
Olvasd el az `AGENTS.md` és a `SPEC.md` 5., 6., 7. és 11. fejezetét.
Implementáld a teljes felszerelés- és meta-rendszert rövidítések nélkül, 100% magyarul:

1. Hozd létre a `src/data/weapons100.ts` (MIND A 104 egyedi magyar fegyver) és `src/data/armors100.ts` (MIND A 100 egyedi magyar felszerelés: 25 Sisak, 25 Mellvért, 25 Nadrág, 25 Cipő) adatfájlokat a `public/assets/weapons/` és `public/assets/armors/` kivágott ikonjaival és az 5 magyar ritkasági kerettel (`Gyakori`, `Ritka`, `Epikus`, `Legendás`, `Ultimátum`).
2. Építsd meg a `TÁSKA` panelt (szűrés, rendezés, felszerelés, tömeges szétszedés -> Aranyfog + Lélekszilánk, és 3→1 **Összeolvasztás**), plusz kösd be mind a **6 tematikus szett** (Hentes, Pestisdoktor, Plüss-Démon, Krematórium, Pszicho-Bohóc, Csont-Király) valós 2/4 és 4/4 harci bónuszait.
3. Implementáld a **Kínzó-Kovácsot** (`+1`-től `+20`-ig szintezés, 5 Átok-ráolvasás valós harci effekttel, mellékstat újrasorsolás és zárolás Vérgyémánttal), a **Boltot** (Gyakori / Epikus / Ultimátum Vér-Láda nyitási animációval és Pity számlálóval + 6 napi ajánlat), a **12 Permanens Talent** fát, a **Bonc-Naplót** (Bestiárium mérföldkő Vérgyémántokkal és +2%/+5% permanens faj-sebzéssel) és a Kezelőpult fül teljes 204 tárgyas kereshető spawnerét + „Mind a 11 Ultimátum Fegyver” gyorsgombot.

Futtasd az `npm test`, `npx tsc --noEmit` és `npm run build` parancsokat, 0 hibával!
```

---

## 6. FÁZIS – Web Audio Hangmotor, Harci Juice, DPS-Mérő & Végső Magyarítási Audit

```text
Olvasd el az `AGENTS.md` és a `SPEC.md` 1., 2. és 11. fejezetét.
Végezd el a játék végső polírozását és teljes magyarítási auditját:

1. Implementáld a Web Audio API szintetizált hangmotort (`src/engine/AudioSynth.ts`) külső hangfájlok nélkül: fegyverlövések, cuppanó vérfröccsenés, csontreccsenés, kritikus csattanás, láncvillám, robbanás, nyaktiló, Aranyfog-csilingelés, boss-ordítás, Legendás harsona, Ultimátum démoni kacaj + procedurális dark-cartoon háttérzene-loop (Főmenü, Harc, Boss).
2. Finomhangold a harci juice-t: hitstop (30-60 ms), képernyőrázás, 25% ÉP alatti vér-vignette + szívverés, 3 szintű Brutalitás kapcsoló (`Cuki` / `Brutális` / `Polgárpukkasztó Max`), valamint készítsd el a futamvégi **DPS-Mérő és Boncolási Jelentés** képernyőt (fegyver/skill/evolúció sebzésmegoszlás %, kifolyt vér literben, max kombó).
3. Teljes audit: ellenőrizd, hogy egyetlen angol felirat sem maradt a UI-ban, a `vite.config.ts` `base: '/goreberry-game/'` beállítása érintetlen, minden a 204 tárgyból, 100 skillből, 15 evolúcióból, 9 karakterből és 20 világból működik, és az `npm test` + `npx tsc --noEmit` + `npm run build` 0 hibával lefut.
```

---

## Az E1–E6 javításokban érvényes kiegészítések

- **Mentés:** v2 kompatibilitás, revízió és író/profilazonosító, `verbogyo-save-write` Web Locks, aktuális állapot újraolvasása és `verbogyo_save_guard` védelem. A sérült mentés helyreállítása és az üres profil indítása csak jóváhagyva történhet; korábbi profilfüggő futam nem írhat az új profilba. A futamvégi `runCommits` nyugta megakadályozza a dupla jóváírást; a sikertelen mentés a megnyitott futamban újrapróbálható. Az egy képkockán belüli ölésnapló- és zsákmánymódosítások egy zárolt mikro-batchben, a 999-es tárgy- és 1 milliárdos valutaplafonnal történnek. A hullám-/szobaváltás, folytatás és rendes kilépés előtti mentés rendezése kötelező; a kényszerített böngészőleállás nem garantálható.
- **Újraéledés:** az ingyenes lehetőségek elfogyása után futamonként egyszer 15 Vérgyémánt, 50% ÉP (felfelé kerekítve), 2,5 mp sebezhetetlenség, atomi mentési levonással.
- **Harci pontosítás:** a Mesterlövész-Átütés előre kilőtt lövedékei minden ellenfélen áthatolnak és +40%/+80%/+120%-ot sebeznek a három szinten; az oszlopok fedezékként megmaradnak. A magyar címkék nem változtatják meg a mentett tárgy- és képességazonosítókat.
- **Hang:** 104 fegyver, 12 hangcsalád, 10 ellenséges támadáscsalád és 20 csapda, Web Audio szintézis, legfeljebb 64 aktív forrás prioritásos keverése. Három 8 ütemes zenei kör, külön zene- és effekthangerő, főnémítás, próbahang, Hang folytatása gomb; nincs külső hangfájl.
- **Teljesítmény:** fix 60 Hz fizika, alapértelmezésben csak a szimulációs lépéshez vagy szükséges frissítéshez tartozó 60 FPS-es rajzolás; választható 120 FPS-es vizuális interpoláció és korlátlan mód. Szünetben nincs ismétlődő Canvas-rajzolás. Natív, 0,8× vagy 0,6× belső felbontás, változatlan találati alakzatokkal és érintővezérléssel.
- **Képbetöltés:** 9 darab 144 px WebP miniatűr, PNG fallback; 36 teljes felbontású hősnézet és 208 tárgyikon veszteségmentes WebP, 20 biomelőnézet q90 WebP. A főmenüben és a Karakter panelen közös reszponzív táborháttér, tartalomverziózott kép-URL-ek; a boss harci PNG maszkok változatlanok. Újragenerálás: `python scripts/slice_assets.py --webp`.
- **Kiadási kapu:** `npm test`, `npx tsc --noEmit`, `npm run build`; a böngészős P1/P2 ellenőrzések Chromiumban és WebKitben futnak, a hibaképek megőrzése egy nap. Pages kiadás csak sikeres teszt és build után. A Vite `base: '/goreberry-game/'` marad.
