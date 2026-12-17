[agents-md-codex-állandó-szabálykönyv.md](https://github.com/user-attachments/files/36483914/agents-md-codex-allando-szabalykonyv.md)
# AGENTS.md – VÉRBOGYÓ: Vidám Kis Mészárlás

## KÖTELEZŐ ALAPSZABÁLYOK (MINDEN FELADATNÁL ÉRVÉNYESEK)

1. **A `SPEC.md` a kizárólagos igazságforrás.** Mielőtt kódot írsz vagy módosítasz, olvasd el a feladatodhoz tartozó fejezeteket a `SPEC.md` fájlból.
2. **100% MAGYAR NYELVŰ JÁTÉK (ZÉRÓ ANGOL SZÖVEG A UI-BAN):**
   * A játék hivatalos címe: **VÉRBOGYÓ: Vidám Kis Mészárlás**.
   * Minden gomb, menüpont, ritkasági szint (**Gyakori, Ritka, Epikus, Legendás, Ultimátum**), statisztika (**ÉP, TÁM, Kritikus Esély, Kritikus Sebzés, Támadási Sebesség, Mozgási Sebesség, Páncél, Kitérés, Életelszívás**), tárgy, skill, boss-név, felugró harci szöveg és leírás **KIZÁRÓLAG MAGYAR NYELVŰ** lehet. (A kódbázis változói, típusai és kommentjei lehetnek angolok.)
3. **ZÉRÓ LUSTASÁG / ZÉRÓ TODO:**
   * Tilos `// TODO`, `// add more here`, `// placeholder` vagy rövidített adatlisták hagyása.
   * Mind a **9 karakternek**, **100 fegyvernek**, **100 felszerelésnek**, **6 szettnek**, **100 skillnek**, **15 evolúciónak**, **12 talentnek** és **20 világnak (500 szintes skálázással)** teljes, működő adatként és valós harci logikával kell szerepelnie a kódban.
4. **GRAFIKAI ASSETEK ÉS SPRITE-SZELETELÉS (`docs/art-bible/`):**
   * A `docs/art-bible/` mappában található 24 db végleges, magyar nyelvű referencia- és ikonlap:
     * `fomenu.png`
     * `karakterek_1.png`, `karakterek_2.png`, `karakterek_3.png`
     * `palyak_1_10.png`, `palyak_11_20.png`
     * `ellensegek_1.png`, `ellensegek_2.png`
     * `fobossok_1.png`, `fobossok_2.png`
     * `fegyverek_1.png` … `fegyverek_7.png`
     * `felszerelesek_1.png` … `felszerelesek_7.png`
   * Készíts egy `scripts/slice_assets.py` (Python + Pillow) előfeldolgozó szkriptet és futtasd le: vágja ki a rácsokból a karaktereket, ellenségeket, 20 főbosst, 20 arénát és a 200+ tárgyikont átlátszó hátterű PNG-kké a `public/assets/` mappába.
   * A `SpriteRenderer.ts` és az `IconRegistry.tsx` elsődlegesen ezeket a kivágott PNG képeket töltse be (squash-and-stretch animációval és dinamikus Canvas vér/VFX effektekkel), és csak akkor essen vissza procedurális rajzfilmes Canvas/SVG rajzolásra, ha egy adott ID-hoz nincs kivágott kép.
5. **TELJESÍTMÉNY & KÖTELEZŐ OBJECT POOLING:**
   * Minden lövedék, részecske, lebegő sebzésszám és pickup KÖTELEZŐEN előre allokált **Object Pool**-t használjon (`src/engine/ObjectPool.ts`), hogy 500+ egyidejű objektumnál és Ultimátum skilleknél is stabil 60 FPS maradjon.
6. **BIZTONSÁGOS MENTÉS ÉS FULL RESET:**
   * A `localStorage` mentés verziózott JSON legyen, hibás vagy régi séma esetén migráljon/ne omoljon össze.
   * Az Admin fül alján lévő **NAGY PIROS `☢️ MINDEN TÖRLÉSE (FULL RESET)`** gomb dupla megerősítés után minden mentett adatot végleg töröljön és tisztán indítsa újra a játékot.
7. **KÖTELEZŐ ELLENŐRZÉS PR ELŐTT:**
   * Minden módosítás végén futtasd a `npx tsc --noEmit` és `npm run build` parancsokat, és csak 0 TypeScript- és build-hibával zárd le a feladatot.
8. **TELEFONON FEKTETETT (`LANDSCAPE`) NÉZET:** Minden képernyőnek, menünek, kártyaválasztónak (`SkillDraftModal`), táskának és a harci HUD-nak hibátlanul és kényelmesen kell működnie telefonon fektetett állásban (`100dvh` magasság, kompakt fektetett kártyák/rácsok, kétkezes bal/jobb érintővezérlés, `touch-none`).
