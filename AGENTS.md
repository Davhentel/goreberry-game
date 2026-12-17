# AGENTS.md – GOREBERRY: Happy Little Slaughter

## KÖTELEZŐ ALAPSZABÁLYOK (MINDEN FELADATNÁL ÉRVÉNYESEK)
1. **A `SPEC.md` a kizárólagos igazságforrás.** Mielőtt kódot írsz, olvasd el a feladatodhoz tartozó fejezeteket a `SPEC.md` fájlból.
2. **ZÉRÓ LUSTASÁG / ZÉRÓ TODO:** Tilos `// TODO`, `// add more here`, `// placeholder`, vagy rövidített adatlisták hagyása. Ha a `SPEC.md` 100 skillt, 15 evolúciót, 9 karaktert, 20 világot vagy 6 item-szettet ír elő, akkor az ÖSSZESET teljes, működő logikával és adattal meg kell írnod.
3. **NULLA KÜLSŐ ASSET FÜGGŐSÉG:** Minden grafika procedurális HTML5 Canvas 2D rajzfilmes vektor-sprite vagy inline SVG (`IconRegistry.tsx`). Tilos külső képlinkeket vagy egyszínű négyzeteket használni.
4. **TELJESÍTMÉNY & OBJECT POOLING:** Minden lövedék (játékos és ellenség), részecske (vér, szikra, konfetti) és lebegő sebzésszám KÖTELEZŐEN előre allokált **Object Pool**-t használjon (`src/engine/ObjectPool.ts`), hogy 500+ egyidejű objektumnál és Ultimate skilleknél is stabil 60 FPS maradjon GC-laggok nélkül.
5. **BIZTONSÁGOS MENTÉS:** A `localStorage` mentés verziózott legyen, hibás vagy régi séma esetén migráljon/ne omoljon össze. A **Nagy Piros FULL RESET** gomb minden mentett adatot teljesen töröljön és tisztán indítsa újra a játékot.
6. **MAGYAR NYELVŰ UI:** A játék teljes felhasználói felülete, nevei, leírásai és morbid humora magyar nyelvű legyen (a kódbázis változói és kommentjei angolok lehetnek).
7. **KÖTELEZŐ ELLENŐRZÉS PR ELŐTT:** Minden módosítás végén futtasd a `npm run build` és `npx tsc --noEmit` parancsokat, és csak 0 TypeScript- és build-hibával zárd le a feladatot.
