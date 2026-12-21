[agents-md-codex-állandó-szabálykönyv.md](https://github.com/user-attachments/files/36483914/agents-md-codex-allando-szabalykonyv.md)
# AGENTS.md – VÉRBOGYÓ: Vidám Kis Mészárlás

## KÖTELEZŐ ALAPSZABÁLYOK (MINDEN FELADATNÁL ÉRVÉNYESEK)

1. **A `SPEC.md` a kizárólagos igazságforrás.** Mielőtt kódot írsz vagy módosítasz, olvasd el a feladatodhoz tartozó fejezeteket a `SPEC.md` fájlból.
2. **100% MAGYAR NYELVŰ JÁTÉK (ZÉRÓ ANGOL SZÖVEG A UI-BAN):**
   * A játék hivatalos címe: **VÉRBOGYÓ: Vidám Kis Mészárlás**.
   * Minden gomb, menüpont, ritkasági szint (**Gyakori, Ritka, Epikus, Legendás, Ultimátum**), statisztika (**ÉP, TÁM, Kritikus Esély, Kritikus Sebzés, Támadási Sebesség, Mozgási Sebesség, Páncél, Kitérés, Életelszívás**), tárgy, skill, boss-név, felugró harci szöveg és leírás **KIZÁRÓLAG MAGYAR NYELVŰ** lehet. (A kódbázis változói, típusai és kommentjei lehetnek angolok.)
3. **ZÉRÓ LUSTASÁG / ZÉRÓ TODO:**
   * Tilos `// TODO`, `// add more here`, `// placeholder` vagy rövidített adatlisták hagyása.
   * Mind a **9 karakternek**, **104 fegyvernek**, **100 felszerelésnek** (összesen 204 tárgy), **6 szettnek**, **100 skillnek**, **15 evolúciónak**, **12 talentnek** és **20 világnak** (200 alap szoba, 10 újrahasznált fizikai akadálysablon, 500 szintes skálázás) teljes, működő adatként és valós harci logikával kell szerepelnie a kódban.
   * A mentett tárgyazonosítókat és a négy bónuszfegyvert is meg kell őrizni. A futamonként egyszer igénybe vehető fizetős újraéledés ára **15 Vérgyémánt**; a szoba folytatásakor nem nullázódhat.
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
6. **BIZTONSÁGOS MENTÉS ÉS CÉLZOTT VISSZAÁLLÍTÁS:**
   * A `localStorage` mentés maradjon v2-es, régebbi érvényes mentésekkel kompatibilis, revíziószámmal (`rev`), íróazonosítóval (`writer`) és profilazonosítóval (`profile`). Minden írás a `verbogyo-save-write` Web Locks zároláson belül, az aktuális mentés újraolvasása és ellenőrzése után történjen. A `verbogyo_save_guard` a védett biztonsági példány, a `storage` esemény szinkronizálja a füleket; Web Locks hiányában tilos a nem atomi mentés.
   * Sérült, szemantikailag érvénytelen vagy ismeretlen verziójú mentésnél a harcot és az írást zárolni kell. Mindkét nyers példány forrással és revízióval exportálható, a `verbogyo_save_quarantine` kulcsban korábbi példányokat megőrző csomag készül. Az ép példány helyreállítása és a tiszta profil indítása külön jóváhagyást igényel. Import, törlés, helyreállítás előtt kétpéldányos tartós archiválás és írási próba, félbeszakadt tranzakciónál `verbogyo_save_repair_txn` jelző és visszagörgetés; bájtpontosságot csak ellenőrzés után szabad állítani. Ha a profil változik, a régi futam, képességek és panelállapotok nem vihetők át.
   * A Kezelőpult alján lévő **NAGY PIROS `☢️ MINDEN TÖRLÉSE`** gomb dupla megerősítés után kizárólag a játék aktív `verbogyo` kulcsát törölje, és a `verbogyo_save_guard` kulcsba nagyobb revíziójú üres profilt írjon. Így régi lap nem állíthatja vissza a törölt haladást. A zárolásra váró törlés megszakítható; a tényleges commit már nem. A korábbi karanténpéldányok, a letöltött mentésfájlok és más alkalmazások eredettárkulcsai érintetlenek; `localStorage.clear()` nem használható.
   * Gazdasági művelet csak a friss, zárolt állapoton történhet; a tényleges mentési és alkalmazási eredmény külön mező. A megjelenített ár/szint elavulásakor nincs levonás, a felszerelés és affix zárolása/feloldása explicit szándék. Kézi szétszedés, naplójutalom és valutaváltás teljes jóváírást igényel az 1 milliárdos plafon alatt. A futamindítás minden módban közös tároló- és Web Locks ellenőrzést végez. A v2 opcionális `runCommits` nyugtája a friss profilon, a jutalommal és feloldással egyetlen atomi tranzakcióban mentődik; sikertelen futamvégi írásnál megmarad a függő eredmény, újrapróbálható, a folytatás sikeres commitig tiltott.
7. **KÖTELEZŐ ELLENŐRZÉS PR ELŐTT:**
   * Minden módosítás végén futtasd a `npx tsc --noEmit` és `npm run build` parancsokat, és csak 0 TypeScript- és build-hibával zárd le a feladatot.
8. **TELEFONON FEKTETETT (`LANDSCAPE`) NÉZET:** Minden képernyőnek, menünek, kártyaválasztónak (`SkillDraftModal`), táskának és a harci HUD-nak hibátlanul és kényelmesen kell működnie telefonon fektetett állásban (`100dvh` magasság, kompakt fektetett kártyák/rácsok, kétkezes bal/jobb érintővezérlés, `touch-none`).
