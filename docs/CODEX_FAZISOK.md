# VÉRBOGYÓ – 6 FÁZISOS CODEX PROMPT-SOROZAT

Minden fázist **külön ChatGPT Codex feladatként** indíts el. Várd meg a Pull Requestet, kattints a **Merge** gombra, és csak utána indítsd a következőt!

---

## 1. FÁZIS – Projekt váz, Sprite-szeletelő, GitHub Pages, 60 FPS Motor, Magyar Főmenü & Admin Panel + RESET

```text
Olvasd el az `AGENTS.md`, a `docs/art-bible/README.md` és a `SPEC.md` 1., 2., 3. és 12. fejezetét.
Építsd fel a VÉRBOGYÓ: Vidám Kis Mészárlás játék 1. fázisát 100%-ban magyar nyelven:

1. Inicializálj egy Vite + React + TypeScript + Tailwind CSS projektet a repó gyökerében, plusz hozz létre egy `.github/workflows/deploy.yml` fájlt automatikus GitHub Pages publikáláshoz (helyes Vite `base` beállítással).
2. Írj egy `scripts/slice_assets.py` (Python + Pillow) szkriptet és futtasd is le: szeletelje ki a `docs/art-bible/` mappában lévő 24 db magyar grafikai lapból a karaktereket (4 nézet), a 20 pályát, a 32 ellenséget, a 20 Főbosst, a 104 fegyverikont és a 104 felszerelés/kincs ikont a `public/assets/` mappába (a világos hátterű karaktereknél és ellenségeknél chroma-key átlátszósággal).
3. Építsd meg a 60 FPS Canvas 2D játékmotort (`src/engine/`): `GameLoop.ts`, `ObjectPool.ts` (előre allokált poolok lövedékekre, részecskékre, szövegekre, pickupokra), `DecalCanvas.ts` (tartós vérréteg), Archero automata + Twin-Stick irányítás és mobil virtuális joystick.
4. Építsd meg a verziózott `localStorage` store-t (`src/store/gameStore.ts`), a `fomenu.jpg` stílusára épülő animált magyar Főmenüt (Kínzó-Tábor), a teljes Beállítások fület és a teljes **Admin fület** (valuták, feloldók, Item/Skill Spawner, Pályaugró 1-500, Isten Mód, One-Hit Kill, sebesség, plusz a **NAGY PIROS `☢️ MINDEN TÖRLÉSE (TELJES RESET)`** gomb dupla megerősítéssel).

Ellenőrizd `npx tsc --noEmit` és `npm run build` futtatásával, 0 hibával!
```

---

## 2. FÁZIS – Mind a 9 Játszható Karakter (4 Szögből, Kivágott Sprite-okkal, Animációkkal, VFX-szel)

```text
Olvasd el az `AGENTS.md` és a `SPEC.md` 4. fejezetét.
Implementáld mind a 9 magyar játszható karaktert (Piroska, Bömbölő Béla, Csontrágó Csabi, Hentes Huba, Kacagó Kíra, Tűpárna Tibi, Nekro-Nóri, Vérfarkas Vilmos, Pestis Pál):

1. Készítsd el a `src/data/characters.ts` és `src/graphics/SpriteRenderer.ts` modulokat a `public/assets/characters/` mappába szeletelt 4 szöges (Elölnézet, Oldalnézet, Hátulnézet, Akciópóz) sprite-ok használatával (squash-and-stretch mozgás, tükrözés, támadás-villanás és egyedi morbid halál animáció mind a 9 karakternél).
2. Kösd be mind a 9 karakter VALÓDI egyedi passzív/aktív harci képességét és VFX-ét a Canvas motorba.
3. A magyar nyelvű `KARAKTER` képernyőn lehessen 4 irányba forgatni a karaktereket, megtekinteni az összes magyar statisztikát, és feloldani őket Aranyfogért vagy Vérgyémántért (vagy Admin fülről).

Ellenőrizd `npx tsc --noEmit` és `npm run build` futtatásával.
```

---

## 3. FÁZIS – Mind a 100 Roguelite Képesség, a 15 Titkos Evolúció, Százalékos Sorsoló & Vér-Újrasorsolás

```text
Olvasd el az `AGENTS.md` és a `SPEC.md` 9. és 10. fejezetét.
Implementáld a teljes futam közbeni roguelite képességrendszert rövidítések nélkül, 100% magyarul:

1. Hozd létre a `src/data/skills100.ts` (MIND A 100 képesség Gyakori/Ritka/Epikus/Legendás/Ultimátum szintekkel) és `src/data/evolutions15.ts` (MIND A 15 titkos evolúció) fájlokat.
2. Építsd meg a `SkillSystem.ts` és `SkillDraftModal.tsx` komponenseket: pontos százalékos sorsolás (44% / 30% / 16% / 8% / 2%), stackelés, garantált Evolúció felajánlás maxolt pároknál, és egyszeri **Újrasorsolás** (Aranyfog VAGY 15% aktuális ÉP feláldozásával **Vér-Újrasorsolás**).
3. Kösd be mind a 100 skill és mind a 15 evolúció valódi harci logikáját és VFX-ét az `ObjectPool` használatával, plusz kösd be a kereshető Skill Spawnert az Admin fülön.

Ellenőrizd `npx tsc --noEmit` és `npm run build` futtatásával.
```

---

## 4. FÁZIS – 20 Egyedi Világ (500 Szintig), 60+ Ellenség, 20 Mini-Boss, 20 Főboss, Végtelen Mészárszék & Extrák

```text
Olvasd el az `AGENTS.md` és a `SPEC.md` 8. és 11. fejezetét.
Építsd meg a teljes világ-, ellenség- és játékmód-rendszert 100% magyarul:

1. Hozd létre a `src/data/biomes20.ts` és `src/data/enemies.ts` modulokat a `public/assets/` mappába kivágott 20 aréna-, 32 ellenség- és 20 Főboss-sprite használatával.
2. Implementáld mind a 20 világ egyedi csapdáit, az 5. szobás Mini-Bossokat, a 9. szobás Vér-Oltárt, a 10. szobás 2 fázisú Főbossokat (200. szinten 3 fázisú Süti-Sátán + 1.2 mp VS Boss-banner), valamint a 201–350 (Rémlátomás) és 351–500 (Pokoli Húsdaráló) skálázást.
3. Tedd be a szobákba az interaktív **Dinamit-Vérhordókat**, **Savtartályokat** és **Húsdaráló Kapcsolókat**, plusz a **Vér-Kombó Számlálót**, a No-Hit **Bűnös Kereskedő („Ördög Alkuja”)** portált, a **Végtelen Mészárszék (Endless Arena)** és a **Napi Kínzó-Kihívások (Mutátorok)** módokat.

Ellenőrizd `npx tsc --noEmit` és `npm run build` futtatásával.
```

---

## 5. FÁZIS – 104 Magyar Fegyver, 100 Felszerelés, 6 Szett, Kínzó-Kovács, Bolt, 12 Talent & Bonc-Napló

```text
Olvasd el az `AGENTS.md` és a `SPEC.md` 5., 6., 7. és 11. fejezetét.
Implementáld a teljes felszerelés- és meta-rendszert rövidítések nélkül, 100% magyarul:

1. Hozd létre a `src/data/weapons100.ts` (MIND A 104 egyedi fegyver) és `src/data/armors100.ts` (MIND A 100 egyedi felszerelés: 25 Sisak, 25 Mellvért, 25 Nadrág, 25 Cipő) adatfájlokat a `public/assets/weapons/` és `public/assets/armors/` kivágott ikonokkal és az 5 magyar ritkasági kerettel (Gyakori -> Ultimátum).
2. Építsd meg a `TÁSKA` panelt (szűrés, felszerelés, tömeges szétszedés, 3→1 **Összeolvasztás**), valamint mind a **6 tematikus szett** (Hentes, Pestisdoktor, Plüss-Démon, Krematórium, Pszicho-Bohóc, Csont-Király) valós 2/4 és 4/4 harci bónuszait.
3. Implementáld a **Kínzó-Kovácsot** (+1..+20, 5 Átok-ráolvasás, stat-reroll/zárolás), a **Boltot** (Pity ládák nyitási animációval + napi 6 ajánlat), a **12 Permanens Talent** fát, a **Bonc-Naplót** (Bestiárium mérföldkő jutalmakkal) és az Admin fül teljes 204 tárgyas kereshető spawnerét.

Ellenőrizd `npx tsc --noEmit` és `npm run build` futtatásával.
```

---

## 6. FÁZIS – Web Audio Hangmotor, Harci Juice, DPS-Mérő & Végső Magyarítási Audit

```text
Olvasd el az `AGENTS.md` és a `SPEC.md` 1., 2. és 11. fejezetét.
Polírozd tökéletesre a játékot:

1. Implementáld a Web Audio API hangmotort (`src/engine/AudioSynth.ts`) az összes rajzfilmes-morbid harci effekttel, Legendás/Ultimátum hangokkal és procedurális háttérzene-looppal.
2. Finomhangold a harci juice-t: hitstop, képernyőrázás, 25% ÉP alatti vér-vignette + szívverés, 3 szintű Brutalitás (Gore) kapcsoló, és készítsd el a futamvégi **DPS-Mérő és Boncolási Jelentés** képernyőt (skill-sebzés megoszlás, kifolyt vér literben, max kombó).
3. Végezz teljes magyarítási és kód-auditot: győződj meg róla, hogy egyetlen angol szöveg sem maradt a UI-ban, minden a 204 tárgyból, 100 skillből, 15 evolúcióból, 9 karakterből és 20 világból működik, és az `npx tsc --noEmit` + `npm run build` 0 hibával lefut.
```
