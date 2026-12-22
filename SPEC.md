# VÉRBOGYÓ: Vidám Kis Mészárlás — Teljes Játék-Specifikáció (SPEC.md)

---

# 1. KONCEPCIÓ, TECHNIKAI ARCHITEKTÚRA ÉS GRAFIKAI MOTOR

* **Cím:** **VÉRBOGYÓ: Vidám Kis Mészárlás**
* **Műfaj:** Böngészőben futó, fix 60 Hz-es fizikájú top-down 2D akció-roguelite (**Archero 2** alapú harcrendszer: mozgás közben kitérés, megálláskor automatikus lövés VAGY választható Twin-Stick egércélzás).
* **Hangulat & Művészeti Irány:** Cukin rajzfilmes, vastag sötét kontúros (`#1A0F14`), élénk cukorka-színpalettájú grafika éles kontrasztban a polgárpukkasztóan morbid, véres, fekete humorú brutalitással (*Happy Tree Friends* × *Cult of the Lamb* × *Archero 2*).
* **Tech Stack:** React + TypeScript + Vite + Tailwind CSS (UI/menük) + egyedi, moduláris HTML5 Canvas 2D játékmotor (`requestAnimationFrame` delta-time loop) + GitHub Actions automatikus deploy GitHub Pages-re (`.github/workflows/deploy.yml`).
* **Tartós Vérréteg (`DecalCanvas.ts`):** A padlón minden szobában megmaradnak a fröccsenő vérfoltok, cukormáz-bélmaradványok, égésnyomok és kirepülő rajzfilmes csontok/szemgolyók a szoba végéig.
* **Grafikai rétegek:** A menü- és valutaikonok tiszta, átlátszó vászonra kerülnek; a harci akcióvariánsokból kivett festett lövedékek és torkolattüzek helyett a motor állapotvezérelt effektjei látszanak. A karaktermenü 36 eredeti illusztrációja, a Bonc-Napló főellenfél-portréi és zárt sziluettjei változatlanok. A kisfőellenfelek saját jelvényt és színvariánst kapnak, amely az arénában és a feloldott naplóbejegyzésben egyezik.
* **Juice & Hang:** Squash-and-stretch animációk, 30–60 ms hitstop kritikusnál, képernyőrázás, dinamikus vér-vignette 25% ÉP alatt, Boss VS Splash-banner, Web Audio API szintetizált hangmotor (`AudioSynth.ts`) és dark-cartoon háttérzene-loop.
* **Hangmotor (E5):** 104 fegyver azonosítóhoz kötött 12 hangcsaládja; az ellenség előkészített és tényleges támadásai, a csapdák hat hangcsaládja távolságfüggő és korlátozott ismétléssel, pajzs, kitérés, gyógyulás, tárgyak, képességek és kombómérföldkövek külön jelzései. A gazdasági sikerhang csak sikeresen alkalmazott és mentett művelethez tartozik. A prioritásos keverő legfeljebb 64 aktív szintetizált forrást enged; a három 8 ütemes zenei kör szünetben és háttérbe kerüléskor elcsendesül, a képességválasztásnál lehalkul. A böngésző által blokkolt hang feloldható a Hang folytatása gombbal.
* **Megjelenítés (E6):** Alapértelmezésben `60 FPS (Ajánlott)`: új szimulációs lépés vagy szükséges képkocka-frissítés nélkül nem ismétli a Canvas rajzolását. A `120 FPS (Interpolált)` vizuálisan a korábbi és aktuális pozíciók közé illeszti a mozgó entitásokat, a kamerát és a lövedékeket/effekteket, a `Korlátlan` az elérhető kijelző-képkockasebességgel rajzol. A fix 60 Hz fizika, a hitstop és a 0 ismétlődő rajzolás szünetben megmarad. A grafikai felbontás `Magas (Natív)`, `Közepes (0,8×)` vagy `Takarékos (0,6×)`: kizárólag a Canvas backing store méretét módosítja, a korábbi natív, legfeljebb 2-es képpontsűrűséghez képest. A CSS-méret, HTML HUD, logikai aréna, találati alakzatok és érintési bemenet változatlan.
* **Képbetöltés (E6):** 9 darab 144 képpontos WebP karakterminiatűr a választórácshoz, PNG fallbackkel. A nagy portréhoz és a négy hősnézethez 36 teljes méretű, veszteségmentes WebP, a 208 tárgyrajzhoz veszteségmentes WebP, a 20 biomelőnézethez q90 WebP készül. Minden eredeti PNG, a harci főellenfél-maszkok és a képek azonosítói megmaradnak. A spotlámpa a már használt reszponzív táborhátteret tölti be; a régi JPEG fallback. Az optimalizált kép-URL-ek tartalomverziót kapnak a gyorsítótár felülírásához.
* **Perzisztencia (`localStorage`):** A futam végleges lezárásakor a szoba, futamképességek és futam-ÉP nem vihetők tovább, de a megvásárolt karakterek, felszerelések, bűbájok, talentek, valuták, Bonc-Napló és feloldott pályák **megmaradnak**. A v2-es JSON mentés régebbi érvényes sémákkal kompatibilis, növekvő revíziószámmal (`rev`), íróazonosítóval (`writer`) és profilazonosítóval (`profile`). Azonos eredetű füleknél a `verbogyo-save-write` Web Locks zárolás alatt a motor mindig az aktuális mentést olvassa újra, azon hajtja végre a módosítást, és a `storage` eseménnyel szinkronizál. A `verbogyo_save_guard` védett biztonsági példány megakadályozza a revízió nélküli régi fül felülírását; importáláskor vagy törléskor a profilazonosító is változik. Web Locks hiányában a mentési művelet nem hajtható végre. Az azonos képkockán keletkezett ölésnapló- és zsákmányjóváírások egy atomi mikro-batchben egyesülnek. A függő köteg a profilazonosítóhoz kötött, a 999 darabos és az 1 milliárdos plafonok a friss zárolt állapoton érvényesek; hullám- és szobaváltás, illetve a szünet utáni folytatás és rendes kilépés a mentés rendezésére vár. Sikertelen mentés a megnyitott futamban újrapróbálható; a zárás vagy háttérbe kerülés utolsó mentési kísérlete nem garantálja a kényszerített böngészőleállás túlélését.
* **Mentés helyreállítása:** Sérült vagy ismeretlen verziójú aktív mentés vagy biztonsági példány esetén a játék megőrzi az eredeti nyers adatot, blokkolja az írásokat és lehetőség szerint a `verbogyo_save_quarantine` kulcsban is karanténba helyezi a nyers adatot. A jelenlévő, szemantikailag hibás v2 adatmezők nem írhatók felül csendben. A helyreállító ablak mindkét nyers példányt külön állapottal, olvasható revízióval, egyedi exporttal és teljes helyreállítási csomaggal mutatja. Ép példány helyreállítása vagy új profil csak külön jóváhagyással, előzetes kétpéldányos archiválással és írási próba után történik. A félbeszakadt profilcsere tartós tranzakciójelzője zárolja a mentést; sikertelen visszagörgetésnél nem állítunk ellenőrizetlen adatmegőrzést. Aktív harc közben a helyreállító ablak megállítja a motort és blokkolja a harci bevitelt. A futam, képességkészlet, fizetett újraéledés és statisztika a profilazonosítóhoz kötött; reset/import után a régi futam lezárul. A normál kampányindítás nem oldhat fel új szintet, a szándékos kezelőpulti pályaugrás külön művelet.

---

# 2. FŐMENÜ, NAVIGÁCIÓ, BEÁLLÍTÁSOK ÉS ADMIN FÜL

A főmenü (`docs/art-bible/fomenu.jpg` alapján) egy animált **Kínzó-Tábor** háttérrel jelenik meg, középen a kiválasztott karakter élő animációjával, alul navigációs sávval:

1. **JÁTÉK:** Fejezetválasztó (1–50. fejezet / 1–500. szint), **VÉGTELEN MÉSZÁRSZÉK (Endless Arena)**, **NAPI KÍNZÓ-KIHÍVÁS (Mutátorok)**, várható zsákmány előnézet, nagy `MÉSZÁRLÁS INDÍTÁSA` gomb.
2. **KARAKTER:** 9 karakter választó, 4 irányba forgatható nézet (Elölnézet / Oldalnézet / Hátulnézet / Akciópóz), statisztikai panel (`ÉP, TÁM, Kritikus Esély, Kritikus Sebzés, Támadási Sebesség, Mozgási Sebesség, Páncél, Kitérés, Életelszívás`).
3. **TÁSKA (Inventory):** 5 felszerelés-slot (**Fegyver, Sisak, Mellvért, Nadrág, Cipő**), szűrés/rendezés, gyors felszerelés, tömeges szétszedés (Lélekszilánkra), **Összeolvasztás (3 azonos ritkaságú tárgy → 1 magasabb ritkaság)**, aktív Szett-bónusz kijelző.
4. **TALENT:** 12 permanensen fejleszthető csomópont Aranyfogért.
5. **KÍNZÓ-KOVÁCS (Enchant):** Tárgy szintlépés (+1-től +20-ig, +10 fölött vizuális izzás), 5 Átok-ráolvasás, Affix újrasorsolás (Lélekszilánk) + stat zárolás (Vérgyémánt).
6. **BOLT (Shop):** Gyakori / Epikus / Ultimátum Vér-Ládák látványos nyitási animációval és Pity rendszerrel, napi 6 rotálódó tárgy, valutaváltó.
7. **BONC-NAPLÓ (Bestiárium):** Összes ellenség, Mini-Boss és Főboss portréja, morbid leírása, ölés-mérföldkövek (10/100/500 ölés, Bossoknál 1/5/15 → Vérgyémánt + permanens +2%/+5% faj-specifikus sebzés).
   * Ékezetfüggetlen keresés a feloldott nevekre; a lezárt lények neve kereséssel sem fedhető fel.
8. **BEÁLLÍTÁSOK:** Zene és hangeffektek külön hangereje, főnémítás és próbahang, **Vér-szint kapcsoló** (`Cuki` / `Brutális` / `Polgárpukkasztó Max`), Képernyőrázás BE/KI, Sebzésszámok BE/KI, Irányítás mód (`Archero Auto-Tűz` / `Twin-Stick Egércélzás`), FPS kijelző, Képfrissítési mód (60 FPS / 120 FPS interpolált / korlátlan) és Grafikai felbontás (natív / 0,8× / 0,6×), Mentés Export/Import JSON.
9. **KEZELŐPULT (a főmenüből és a szünetmenüből is elérhető):**
   * Valuta hozzáadása: `+10k / +1M Aranyfog`, `+1k / +100k Vérgyémánt`, `+1k Lélekszilánk`.
   * **Összes karakter és összes pálya (1–500) feloldása.**
   * **Tárgy-Generátor:** Kereshető lista mind a **104 fegyverhez** és **100 felszereléshez** (204 tárgy) + „Mind a 11 Ultimátum Fegyver Hozzáadása” gyorsgomb.
   * **Pályaugró:** Ugrás bármelyik szintre (1–500) vagy azonnali Boss-szobába.
   * **Harc-Cheatek:** Halhatatlanság (God Mode), Együtéses Ölés (One-Hit Kill), 10x Sebesség, kereshető **Skill & Evolúció Spawner** (mind a 100 skill + 15 evolúció).
   * **NAGY PIROS TÖRLŐGOMB:** Pulzáló, veszélycsíkos piros gomb a panel alján: `☢️ MINDEN TÖRLÉSE`. Dupla megerősítés után kizárólag a játék aktív `verbogyo` mentési kulcsát törli, a `verbogyo_save_guard` kulcsba új, nagyobb revíziószámú üres profilt ír, majd tisztán újraindul. A zárra váró törlés Mégse/Esc gombbal visszavonható; a commit kezdetétől a törlés nem megszakítható. A korábbi karanténpéldányok, a letöltött mentésfájlok és az eredettár más alkalmazásokhoz tartozó adatai megmaradnak.

**Boncolási jelentés:** külön számláló a legyőzött kisfőellenfeleknek és a főellenfeleknek. A vérliter-becslés minden eseménynél az aktuális Brutalitással számol (Cuki: 0,25×, Brutális: 1×, Polgárpukkasztó Max: 2,2×).

---

# 3. A 9 JÁTSZHATÓ KARAKTER (4 SZÖGBŐL, ANIMÁCIÓKKAL ÉS EGYEDI KÉPESSÉGEKKEL)

Referencia lapok: `docs/art-bible/karakterek_1.jpg`, `karakterek_2.jpg`, `karakterek_3.jpg`. Minden karakternek van: Elöl/Oldal/Hátul/Akciópóz sprite-ja, Idle/Futás/Támadás/Skill/Találat/Morbid Halál animációja.

1. **Piroska (Piromán Mágus):** ÉP: 90 | TÁM: 28 | Seb: 1.1 | Krit: 15% | Mozgás: 100%. *Passzív:* Minden 4. lövés robbanó Napalm-muffin (területi égés).
2. **Bömbölő Béla (Vér-Monk):** ÉP: 135 | TÁM: 22 | Seb: 1.6 | Krit: 12% | Mozgás: 112%. *Passzív:* Chi-lökéshullámok; minden 5. ütés tenyér-robbanás (hátralökés + fali szétkenés).
3. **Csontrágó Csabi (Vudu Sámán):** ÉP: 105 | TÁM: 24 | Seb: 1.2 | Krit: 10% | Mozgás: 102%. *Passzív:* 8 mp-enként lerak egy Átkozott Totemet (mérgező nyálka + lassítás).
4. **Hentes Huba (Berserker Harcos):** ÉP: 165 | TÁM: 30 | Seb: 0.95 | Krit: 14% | Mozgás: 94%. *Passzív:* Minél kevesebb az ÉP-je, annál gyorsabb és erősebb (max +80% Berserk) + pörgő bárd-forgószél.
5. **Kacagó Kíra (Zsigerelő Orgyilkos):** ÉP: 85 | TÁM: 26 | Seb: 1.75 | Krit: 28% | Mozgás: 120%. *Passzív:* 20% alap kitérés; sikeres kitérés után a következő támadás garantált 300%-os Kritikus Vérzés.
6. **Tűpárna Tibi (Csontnyíl Íjász):** ÉP: 95 | TÁM: 25 | Seb: 1.45 | Krit: 20% | Mozgás: 108%. *Passzív:* Minden 3. lövés automatikusan kettéválik és átszúr +1 célpontot.
7. **Nekro-Nóri (Hulla-Karmester):** ÉP: 100 | TÁM: 21 | Seb: 1.15 | Krit: 12% | Mozgás: 100%. *Passzív:* Max 3 Cuki Csontváz-Nyulat idéz a megölt ellenségekből; a holttesteket felrobbantja (vér + csontszilánk AoE).
8. **Vérfarkas Vilmos (Mutáns Druida):** ÉP: 155 | TÁM: 27 | Seb: 1.05 | Krit: 15% | Mozgás: 98%. *Passzív:* 10 mp-enként 4 mp-re Bestia-módba vált (+40% méret, +50% páncél, körkörös karmolás + földrengés).
9. **Pestis Pál (Pestisdoktor):** ÉP: 110 | TÁM: 23 | Seb: 1.35 | Krit: 16% | Mozgás: 106%. *Passzív:* Támadásai Pestis-stackeket raknak; fertőzött ellenség halálakor a pestis és savrobbanás átugrik a közeliekre + Szellem-Százlábú átsuhanás.

---

# 4. RITKASÁGOK, GAZDASÁG, KÍNZÓ-KOVÁCS ÉS 12 PERMANENS TALENT

### 4.1 Ritkasági Szintek

| Ritkaság | Szín | Keret & Drop Effekt | Stat szorzó |
| --- | --- | --- | --- |
| **Gyakori** | `#B0B8C4` | Matt szürke keret, fehér fénycsóva | 1.0x (0 affix) |
| **Ritka** | `#2B8CFF` | Kék pulzáló keret, kék szikrák | 1.35x (1 affix) |
| **Epikus** | `#A83CFF` | Forgó lila neon + lila villámcsapás dropnál | 1.85x (2 affix) |
| **Legendás** | `#FF9900` | Lángoló arany keret, égig érő fénysugár, harsona | 2.6x (3 affix + Passzív) |
| **Ultimátum** | `#FF1E42` + Prizmatikus | Glitch-elő vérvörös-szivárvány keret, 0.5 mp elsötétülés + démoni kacaj | 4.0x (4 affix + Brutális Passzív) |

### 4.2 Valuták és Kínzó-Kovács

* **Aranyfog:** Talentek, Item +1..+20 fejlesztés, napi Bolt, futam közbeni Skill Újrasorsolás.
* **Vérgyémánt:** Epikus/Ultimátum Vér-Ládák, Karakterek feloldása, Enchant stat-zárolás, futamonként 1x Újraéledés (15 Vérgyémánt, 50% ÉP, 2,5 mp sebezhetetlenség az ingyenes feltámadások után).
* **Lélekszilánk:** Enchantolás, 5 Átok-ráolvasás (*Vér-Szomj, Tűz-Krematórium, Elektro-Sokk, Sav-Hányás, Fagy-Hullaház*), affix újrasorsolás.

**Fizetős újraéledés:** Ha a Halhatatlan Düh és a Második Esély már nem nyújt ingyenes feltámadást, legalább 15 Vérgyémánt esetén a harc megáll, és a játékos választhat az újraéledés vagy a halál elfogadása között. A levonás a friss mentési egyenleg ellenőrzésével, Web Locks tranzakcióban történik; csak sikeres mentés után töltődik vissza a maximális ÉP fele (felfelé kerekítve), és indul a 2,5 mp sebezhetetlenség. Az elfogadott újraéledés futamonként egyszeri, a következő szobában is felhasznált marad. Elutasításkor, illetve ha a fizetéshez nincs elegendő Vérgyémánt vagy a mentés nem sikerül, a futam lezárul.

**Atomi gazdasági műveletek:** Az Aranyfog, Vérgyémánt és Lélekszilánk maximuma külön-külön 1 000 000 000. Kézi szétszedés, naplómérföldkő és valutaváltás csak teljes jóváíráskor fogyaszt tárgyat/jogosultságot/forrásvalutát. A Kovács és az adottságok a kijelzett ár és állapot alapján hajthatók végre; elavult ajánlatnál nincs rejtett drágább levonás. Felszerelés, levétel, mellékstat-zárolás és -feloldás külön, idempotens művelet. A Bolt teljes tárgykészletnél nem terhel, a Kezelőpult a ténylegesen hozzáadott és plafon miatt elutasított mennyiséget jelzi. A győzelmi előnézet külön mutatja az alapjutalmat és a tárcába jelenleg beférő összeget.

**Futamvégi nyugta:** Minden játékmód előtt ellenőrzött Web Locks és tárolóírás szükséges. A futamvégi jutalmak a v2-es opcionális `runCommits` nyugtaazonosítóval, a friss mentésben egyszer kerülnek jóváírásra; a következő szint feloldása ugyanabban a tranzakcióban történik. Mentési hiba esetén a lezárt futam nem folytatható, amíg a függő jutalmat sikeresen újra nem mentették vagy a játékos kifejezetten el nem vetette. A már jóváírt zsákmány megmarad, a nyugta csak tényleges jóváírásokat számol. A függő eredmény a megnyitott futam memóriájában van; a lap bezárása előtt célszerű újrapróbálni.

### 4.3 A 12 Permanens Talent

1. **Bőrkeményedés** (+Max ÉP) | 2. **Hentes Erő** (+Alap TÁM) | 3. **Szemkiszúrás** (+Krit Esély) | 4. **Kíméletlen Csapás** (+Krit Sebzés) | 5. **Koffein-Túladagolás** (+Támadási Sebesség) | 6. **Olajozott Talpak** (+Mozgási Sebesség) | 7. **Vámpír-Íny** (+ÉP szoba után) | 8. **Aranyásó Fogorvos** (+% Aranyfog) | 9. **Mázlista Hulla** (+% Ritka–Ultimátum drop) | 10. **Kezdő Lökés** (+1 bónusz skill futam elején) | 11. **Kínzó-Páncél** (sebzéscsökkentés) | 12. **Második Esély** (1x ingyenes halál-túlélés 30% ÉP-vel).

---

# 5. A 104 EGYEDI FEGYVER (`src/data/weapons100.ts`)

Referencia lapok: `docs/art-bible/fegyverek_1.jpg` … `fegyverek_7.jpg`.

A 100 alapfegyver mellett négy bónuszfegyver is a tényleges játék része. A teljes ritkasági megoszlás: 21 Gyakori, 26 Ritka, 26 Epikus, 20 Legendás és 11 Ultimátum. Az alábbi sorszámok a katalógus sorrendjét követik, a mentett azonosítók nullától indulnak.

* **Gyakori (1–20):** 1. Rozsdás Hentesbárd, 2. Szöges Baseballütő, 3. Fog-Csúzli, 4. Gyufa-Pálca, 5. Törött Sörösüveg, 6. Csorba Kenyérkés, 7. Óvodás Olló, 8. Bádog Lapát, 9. Kerti Gereblye, 10. Fakéreg Íj, 11. Vízágyú (Hígítóval), 12. Repedt Sodrófa, 13. Horgászbot Horoggal, 14. Élezett Vonalzó, 15. Krumplinyomó Pöröly, 16. Drótkefe-Buzogány, 17. Gumilabda-Vető, 18. Csont-Fúvócső, 19. Füstölgő Vasaló, 20. Rozsdás Csavarhúzó.
* **Ritka (21–45):** 21. Cukorka-Csíkos Tőr, 22. Véres Serpenyő, 23. Plüss-Bélésű Sörétes, 24. TNT Dinamit-Csokor, 25. Varázsceruza, 26. Vágóhídi Húskampó, 27. Jégcsap-Számszeríj, 28. Savas Habverő, 29. Sokkoló Zseblámpa, 30. Szöges Deszka, 31. Gumicsirke-Pöröly, 32. Mézeskalács Dobócsillag, 33. Lángoló Pizza-Lapát, 34. Fogorvosi Kézi Fúró, 35. Szögesdrót Korbi, 36. Patkány-Katapult, 37. Csont-Bumeráng, 38. Tűzijáték-Vető, 39. Zsugorfej-Parittya, 40. Tűznyelő Cső, 41. Üvegszilánk-Vető, 42. Mérges Gomba-Bot, 43. Bohóc Hangágyú, 44. Vérző Rózsa-Tőr, 45. Elektro Légycsapó.
* **Epikus (46–70):** 46. Körfűrész-Pár, 47. Csont-Pöröly, 48. Bordakosár Számszeríj, 49. Koponya-Bot, 50. Szegecsbelövő Géppuska, 51. Vér-Láncos Sarló, 52. Fagyis-Ágyú, 53. Krematórium Lángszóró, 54. Defibrillátor-Kesztyű, 55. Porcelánbaba-Vető, 56. Hentes-Kaszapenge, 57. Savas Tűzoltókészülék, 58. Karmesteri Csontpálca, 59. Cukormázas Sörétes, 60. Villámhárító Lándzsa, 61. Óriás Sebészszike, 62. Lufi-Bomba Készlet, 63. Mágneses Ágyú, 64. Kaktusz-Buzogány, 65. Gőz-Kalapács, 66. Vámpír-Bumeráng, 67. Kényszerzubbony-Hálóvető, 68. Neon-Lézerpálca, 69. Kenyérpirító-Ágyú, 70. Gördeszka-Bárd.
* **Legendás (71–90):** 71. Cukorkacsíkos Láncfűrész, 72. Óriás Kertészolló, 73. Izzó Koponya-Bárd, 74. Pestis-Fecskendő Lándzsa, 75. Cukor-Gépágyú, 76. Sikoltó Vudu-Bábu, 77. Télapó-Terminátor Ágyú, 78. Gép-Tehén Tőgylézer, 79. Szent Diabétesz Lándzsája, 80. Nyaktiló-Körfűrész Vető, 81. Karamell-Hentes Nagyszekerce, 82. Fekete Özvegy Nyílpuska, 83. Káosz-Bohóc Ágyú, 84. Agy-Hullám Pálca, 85. Vérfarkas-Karmok, 86. Szellem-Százlábú Ostor, 87. Kripta-Rakétavető, 88. Röntgen-Mesterlövész Puska, 89. Láva-Bárány Harangja, 90. Angyali Géppisztoly.
* **Ultimátum (91–100):** 91. VÉR-KASZA, 92. HÚSDARÁLÓ JOGAR, 93. KÁOSZ-KATANA, 94. NAPALM-MUFFIN ÁGYÚ, 95. SZEMGOLYÓ-LÉZER PUSKA, 96. FEKETE LYUK BOT, 97. SÜTI-SÁTÁN LÁNGSZÓRÓJA, 98. IDŐ-NYAKTILÓ PUSKA, 99. PLÜSS KARMESTERBOT, 100. MINDEN-DARÁLÓ Ω.
* **Bónuszfegyverek (101–104):** 101. Véres Tégla (Gyakori), 102. Síp-Gránát (Ritka), 103. Piranha Bot (Epikus), 104. Vérbogyó Gránátvető (Ultimátum).

---

# 6. A 100 EGYEDI FELSZERELÉS ÉS 6 SZETT (`src/data/armors100.ts`)

Referencia lapok: `docs/art-bible/felszerelesek_1.jpg` … `felszerelesek_7.jpg`.

### A 6 Tematikus Item-Szett (2/4 és 4/4 bónuszok):

1. **Hentes Szett:** 2/4: +20% TÁM, krit vérzést okoz | 4/4: kritnél 25% eséllyel gyógyító véres kolbász (+8% ÉP, +30% sebesség).
2. **Pestisdoktor Szett:** 2/4: +35% Méreg/Sav, +15% mozgás | 4/4: mérgezett halálakor mindenki megkapja a stackeket + savrobbanás.
3. **Plüss-Démon Szett:** 2/4: +25% ÉP, +15% idézett sebzés | 4/4: találatnál tomboló Démoni Plüssmaci ugrik ki (400% TÁM AoE).
4. **Krematórium Szett:** 2/4: +30% Tűz/Robbanás, tűzcsapda-immunitás | 4/4: minden 8. lövés robbanó hordót idéz.
5. **Pszicho-Bohóc Szett:** 2/4: +12% Krit, +10% Kitérés | 4/4: sikeres kitérésnél 3 kritikus lufi-bomba repül ki.
6. **Csont-Király Szett:** 2/4: +20% Boss-sebzés, +20% Lélekszilánk | 4/4: szoba elején 3 lövedék-blokkoló csontpajzs.

### A 100 Felszerelés (25 Sisak, 25 Mellvért, 25 Nadrág, 25 Cipő):

* **Sisakok (1–25):** 1. Vödör-Sisak, 2. Papírzacskó Maszk, 3. Szűrő-Sisak, 4. Cserkész-Kalap, 5. Biciklis Sisak, 6. Véres Nyuszifül-Pánt, 7. Múmia-Fejpánt, 8. Hentes Sapka, 9. Repedt Gázálarc, 10. Tűzoltó Sisak, 11. Bohóc-Paróka Koponyával, 12. Pestis-Csőrmaszk, 13. Plüss-Maci Maszk, 14. Vudu Bikakoponya, 15. Hegesztőmaszk, 16. Csont Diadém, 17. Röntgen-Szemüveg, 18. Királyi Fog-Korona, 19. Mészáros Maszk, 20. Fő-Pestis Sisak, 21. Kiborg Télapó Sapka, 22. Tízszemű Glória, 23. Démoni Plüss-Kapucni (Sátán Kapucni), 24. SÜTI-SÁTÁN KORONA, 25. GIGANTIKUS AGY-BÚRA.
* **Mellvértek (26–50):** 26. Hentes Kötény, 27. Foltos Póló, 28. Karton Páncél, 29. Favágóing, 30. Kevlár Mellény, 31. Tüskés Pizsama, 32. Orvosi Köpeny, 33. Gumikacsa Mellény, 34. Cirkuszi Frakk, 35. Szöges Bőrdzseki, 36. Csont-Fűző, 37. Pestis Köpeny, 38. Kényszerzubbony, 39. Pillecukor Páncél, 40. Hővédő Zubbony, 41. Plüss Mellény, 42. Láva-Vért, 43. Kínzó-Vaspáncél, 44. Mészáros Vért, 45. Sokk Mellvért, 46. Porcelán Vért, 47. Koporsó Pajzsvért, 48. ÉLŐ HÚS-PÁNCÉL, 49. REAKTOR VÉRT, 50. SÜTI-SÁTÁN BUNDÁJA.
* **Nadrágok (51–75):** 51. Foltos Kantáros, 52. Véres Rövidnadrág, 53. Szakadt Melegítő, 54. Cserkész Sort, 55. Bádog Ágyékvédő, 56. Kockás Gatya, 57. Bohóc Nadrág, 58. Halász Nadrág, 59. Punk Farmer, 60. Árnyék Bugyogó, 61. Csont Leggings, 62. Pestis Nadrág, 63. Azbeszt Nadrág, 64. Plüss Gatya, 65. Műtéti Nadrág, 66. Mészáros Gatya, 67. PÁNCÉL PELENKA, 68. Zsonglőr Nadrág, 69. Vudu Ágyékkötő, 70. Sivatagi Gatya, 71. Fagyos Nadrág, 72. Tükör Nadrág, 73. DÉMON NADRÁG, 74. KRONOSZ NADRÁG, 75. VÉGTELEN GATYA.
* **Cipők (76–100):** 76. Vér-Gumicsizma, 77. Lyukas Tornacipő, 78. Nyuszi Papucs, 79. Fapapucs, 80. Szöges Focicipő, 81. Acél Bakancs, 82. Bohóc Cipő, 83. Pestis Csizma, 84. Korcsolya Csizma, 85. Koponya Papucs, 86. Szárnyas Görkori, 87. Krematórium Csizma, 88. Plüss-Mancs Csizma, 89. Rugós Bakancs, 90. Elektro Cipő, 91. Vér-Sikló Korcsolya, 92. Nindzsa Tabi, 93. Sav-Taposó Csizma, 94. Csont Lovagcsizma, 95. Rakétacipő, 96. Kiborg Lábak, 97. Hóhér Tűsarkú, 98. LÁNGOLÓ PATA, 99. DIMENZIÓ GÖRKORI, 100. ISTENI VÉRTAPOSÓ.

---

# 7. A 20 EGYEDI VILÁG (200 ALAP SZOBA, 10 FIZIKAI SABLON, SKÁLÁZÁS 500 SZINTIG)

Referencia lapok: `palyak_1_10.jpg`, `palyak_11_20.jpg`, `ellensegek_1.jpg`, `ellensegek_2.jpg`, `fobossok_1.jpg`, `fobossok_2.jpg`.

* **Struktúra:** 1 világ = 10 szoba (5. szoba: Mini-Boss, 9. szoba: Elit + Vér-Oltár, 10. szoba: 2–3 fázisú Nagy Boss).
* **Arenageometria:** A 20 világ 10-10 szobájához (összesen 200 alap szoba) a `src/data/biomes20.ts` határozza meg a sablonsorrendet, a világ saját ellenfeleit, csapdáit és harci mintáit. A fizikai akadályok elrendezése a `src/engine/Arena.ts` 10 újrahasznált sablonjára épül, nem 200 külön geometriai pályára. Az 500 kampányszint a világokat újrahasznosítva skálázódik, az 500. szint Süti-Sátán tróntermében zárul.
* **500 szintes skálázás:** 1–200. szint: Normál | 201–350. szint: **Rémlátomás** (mutáns affixok, sötét szűrő, 2x Ultimátum drop) | 351–500. szint: **Pokoli Húsdaráló** (dupla Mini-Boss, 3 fázisú Bossok, vérvörös apokalipszis).
* **A 20 Világ és Főbossai:**
   1. Vattacukor Mészárszék → *Karamell Hentes*
   2. Vidám Óvoda Romjai → *Marika Néni*
   3. Plüss Boncterem → *Franken-Plüss*
   4. Gombás Meseerdő → *Király-Galóca*
   5. Fogtündér Kamra → *Fogtündér Melinda*
   6. Cukormáz Temető → *Csont-Gróf Kálmán*
   7. Bohóc Cirkusz → *Kacagó Kázmér*
   8. Húsdaráló Farm → *Gép-Tehén 3000*
   9. Sav-Mocsár → *Kacsa-Király Károly*
  10. Mézeskalács Falu → *Banyaszörny Berta*
  11. Baba-Klinika → *Annabella Baba*
  12. Szivárvány Csatorna → *Patkány-Császár*
  13. Édesség Inkvizíció → *Szent Diabétesz*
  14. Hógolyós Fagyasztó → *Télapó-Terminátor*
  15. Nyaktiló Vidámpark → *Nyaktiló-Körhinta*
  16. Apokalipszis Sivatag → *Vér-Homokféreg*
  17. Neon-Kórterem → *Nagy Agy Üvegben*
  18. Lávakatlan → *Láva-Bárány*
  19. Mészáros Mennyország → *Főangyal Gábriel*
  20. Süti-Sátán Trónterme → *SÜTI-SÁTÁN (3 fázisú Végső Főboss)*

---

# 8. A 100 ROGUELITE KÉPESSÉG (`skills100.ts`) ÉS 15 TITKOS EVOLÚCIÓ (`evolutions15.ts`)

* **Sorsolási esélyek:** Gyakori `44%` (Max Lv 5) | Ritka `30%` (Max Lv 5) | Epikus `16%` (Max Lv 3) | Legendás `8%` (Max Lv 3) | Ultimátum `2%` (Max Lv 2).
* **Újrasorsolás (1x / választás):** Aranyfog (`100 × aktuális szoba`) VAGY **Vér-Újrasorsolás** (`15% aktuális ÉP feláldozása`).
* **Harci szinergiák:** A Sorozatlövés minden leadott alap-sortűzhöz önálló, előre lefoglalt, 75 ms-os szimulációs időközű utólövéseket ütemez. Szünet és hitstop nem lépteti az ütemezést, halál és szobaváltás törli. Az elemi időszakos sebzés egyetlen ÉP-tranzakcióban, de tűz/méreg/vérzés típusonként eltérő szettszorzóval és külön naplósorral számolódik. Az erősebb aktív lassítás és a hosszabb kábítás nem írható felül gyengébb hatással.
* **Gyakori (1–30):** 1. Élesebb Penge, 2. Gyorsabb Rángatózás, 3. Kövér Szív, 4. Koffein-Lövés, 5. Szemre Célzás, 6. Brutális Kritikus, 7. Vastagabb Bőr, 8. Elsősegély-Nyalka, 9. Hosszabb Lövedék, 10. Szikra-Lövedék, 11. Jégkocka-Lövedék, 12. Puki-Méreg, 13. Statikus Csípés, 14. Hátralökő Fülest, 15. Vér-Mágnes, 16. Aranyfog-Éhség, 17. Gyorsabb Kitérés, 18. Nagyobb Kaliber, 19. Összetört Csontok, 20. Első Vér, 21. Tüskés Bőr, 22. Hulla-Nasi, 23. Kisebb Célpont, 24. Üres Tár Düh, 25. Futó-Adrenalin, 26. Pajzs-Törő, 27. Főellenfél-Alázó, 28. Részecske-Fröccs, 29. Szellem-Lépés, 30. Tanulékony Mészáros.
* **Ritka (31–55):** 31. Dupla Cső, 32. Átlós Szórás, 33. Oldalsó Lövedékek, 34. Hátbalövő, 35. Pattogó Golyók, 36. Fal-Pattogás, 37. Átszúró Nyíl, 38. Keringő Bárdok, 39. Keringő Tűzgömbök, 40. Keringő Jégcsapok, 41. Keringő Áramgömbök, 42. Rázó Lövedék, 43. Vérző Sebek, 44. Öngyilkos Plüss-Pók, 45. Kritikus Robbanás, 46. Szent Védőburok, 47. Fagyos Föld, 48. Lángoló Talpak, 49. Vámpír-Harapás, 50. Szilánk-Halál, 51. Célkövető Szemgolyók, 52. Óriás-Gyilkos, 53. Fúró-Körfűrész, 54. Pestis-Tócsa, 55. Dühös Visszacsapás.
* **Epikus (56–75):** 56. Sorozatlövés, 57. Láncvillám-Vihar, 58. Vér-Szökőkút, 59. Meteor-Muffin, 60. Fekete Lyuk Gránát, 61. Tükörkép-Klón, 62. Láncfűrész-Bumeráng, 63. Fagyasztó Széttörés, 64. Tűznóva Gyűrű, 65. Hentes-Kampó, 66. Savas Eső, 67. Pajzs-Pörgettyű, 68. Kivégző-Nyaktiló, 69. Mérgező Csapda-Vonal, 70. Őrjöngő Szívverés, 71. Kacagó Átok, 72. Túlterhelt Lézer, 73. Csont-Ketrec, 74. Adrenalin-Golyóidő, 75. Szárnyas Mini-Kísérő.
* **Legendás (76–90):** 76. Golyó-Vihar, 77. Zeusz Kínzószéke, 78. Vér-Mágus Örvény, 79. Káosz-Prizma, 80. Halhatatlan Düh, 81. Krematórium-Aura, 82. Nukleáris Plüss-Bomba, 83. Idő-Fagyasztó Óra, 84. Vámpír-Nagyúr, 85. Dupla Elemi Fúzió, 86. Húsdaráló-Tornádó, 87. Mesterlövész-Átütés, 88. Nekro-Hadsereg, 89. Kísértet-Fegyvertár, 90. Mohó Ördög Alkuja.
* **Ultimátum (91–100):** 91. APOKALIPSZIS-GÉPÁGYÚ, 92. VÉRISZONY-ISTEN MÓD, 93. SZIVÁRVÁNYOS HALÁLSUGÁR, 94. A NAGY HÚSDARÁLÓ, 95. VÉGTELEN KLÓN-MÉSZÁRLÁS, 96. ISTENI NYAKTILÓ-ESŐ, 97. HIBA-VALÓSÁGTÖRÉS, 98. SÜTI-SÁTÁN ÁLDÁSA, 99. IDŐ-PARADOXON VISSZAPÖRGETŐ, 100. POLGÁRPUKKASZTÓ FINÁLÉ (VÉRNÓVA).

### A 15 Titkos Skill-Evolúció (Max Lv párok összeolvadása):

 1. Dupla Cső + Láncvillám-Vihar → **TESLA-GOLYÓSZÓRÓ**
 2. Keringő Bárdok + Vérző Sebek → **HÚSDARÁLÓ-KORONA**
 3. Keringő Tűzgömbök + Tűznóva Gyűrű → **KREMATÓRIUM-NAPRENDSZER**
 4. Jégkocka-Lövedék + Fagyasztó Széttörés → **ABSZOLÚT HULLAHÁZ**
 5. Pattogó Golyók + Fal-Pattogás → **VÉGTELEN FLIPPER-MÉSZÁRLÁS**
 6. Vámpír-Harapás + Vér-Szökőkút → **DRAKULA-KÚT**
 7. Fekete Lyuk Gránát + Meteor-Muffin → **SZUPERNÓVA-CUKRÁSZDA**
 8. Puki-Méreg + Pestis-Tócsa → **CSERNOBIL-MOCSÁR**
 9. Célkövető Szemgolyók + Túlterhelt Lézer → **HALÁLCSILLAG-TEKINTET**
10. Öngyilkos Plüss-Pók + Szárnyas Mini-Kísérő → **PLÜSS-DRÓN RAJ**
11. Kivégző-Nyaktiló + Mesterlövész-Átütés → **KIRÁLYI VÉRPAD**
12. Láncfűrész-Bumeráng + Fúró-Körfűrész → **VISSZATÉRŐ DARÁLÓGÉP**
13. Szent Védőburok + Pajzs-Pörgettyű → **ÁTTÖRHETETLEN KOPONYA-BUNKER**
14. Tükörkép-Klón + Sorozatlövés → **SKIZOFRÉN SORTŰZ**
15. Kacagó Átok + Nekro-Hadsereg → **ŐRÜLT ZOMBI-SZEKTA**

A PLÜSS-DRÓN RAJ célkövető, robbanó plüsspók-lövedékeinek sebzése az evolúció saját sorára kerül. A Mesterlövész-Átütés leírása: „Az előre kilőtt lövedékek minden ellenfélen áthatolnak és +40%/+80%/+120%-ot sebeznek.” A három érték az 1., 2. és 3. képességszinthez tartozik; az oszlopok továbbra is fedezéket adnak.

---

# 9. EXTRA JÁTÉKRENDSZEREK ÉS TELJESÍTMÉNY

* **Vér-Kombó & Morbid Bemondó:** 3 mp-en belüli sorozatöléseknél pörgő kombó (*Fröccsen! → Húsdaráló! → Bűnügyi Helyszín! → POLGÁRPUKKASZTÓ MÉSZÁRLÁS!*, +15% Támadási Sebesség és +20% Aranyfog).
* **Bűnös Kereskedő („Ördög Alkuja”):** Sérülés nélküli (No-Hit) kisfőellenfél- vagy főellenfélharc után, kizárólag folytatható futamnál megnyíló portál, ahol Max ÉP-ért (-25%) Legendás/Ultimátum skill vásárolható, ha még van megfelelő fejleszthető képesség. Az 500. kampányszint és a napi kihívás 10. szobája után nincs alku.
* **Interaktív Szoba-Elemek:** Szétlőhető Dinamit-Vérhordó, Savtartály és ráléphető Húsdaráló Kapcsoló.
* **Végtelen Mészárszék (Endless Arena):** 10 hullámonként biom-váltás és új akadálysablon; az adott biom tíz hulláma ugyanazt a fizikai elrendezést használja, minden hullám után skill-választás, High Score és Max DPS mentés.
* **Napi Kínzó-Kihívások:** Napi random mutátoros 10 szobás futam dupla Vérgyémántért.
* **Futamvégi DPS Meter:** Halálkor/győzelemkor százalékos sebzésbontás skillenként, kifolyt rajzfilmes vér literben és megölt ellenségek száma.
* **Object Pooling (`src/engine/ObjectPool.ts`):** Előre allokált poolok (`PlayerProjectiles: 600`, `EnemyProjectiles: 600`, `Particles: 1500`, `FloatingTexts: 200`, `Pickups: 300`).
