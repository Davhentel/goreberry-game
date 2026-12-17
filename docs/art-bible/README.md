# VÉRBOGYÓ: Vidám Kis Mészárlás – Grafikai Atlasz (`docs/art-bible/`)

Ez a mappa tartalmazza a játék mind a **24 db 100%-ban magyar nyelvű, nagyfelbontású grafikai lapját** (`2720×1530` JPEG), amelyekből a `scripts/slice_assets.py` automatikusan legenerálja a `public/assets/` sprite-okat és ikonokat.

## Fájl-térkép és Rács-elrendezés (`scripts/slice_assets.py` számára)

| Fájlnév | Kategória | Rács / Tartalom |
|---|---|---|
| `fomenu.jpg` | Főmenü UI | Főmenü elrendezés, Kínzó-Tábor háttér, magyar navigáció és színpaletta |
| `karakterek_1.jpg` | Játszható karakterek (1–3) | 3 sor × 4 oszlop (Elöl, Oldal, Hátul, Akciópóz): Piroska, Bömbölő Béla, Csontrágó Csabi |
| `karakterek_2.jpg` | Játszható karakterek (4–6) | 3 sor × 4 oszlop: Hentes Huba, Kacagó Kíra, Tűpárna Tibi |
| `karakterek_3.jpg` | Játszható karakterek (7–9) | 3 sor × 4 oszlop: Nekro-Nóri, Vérfarkas Vilmos, Pestis Pál |
| `palyak_1_10.jpg` | Pályák és arénák (1–10) | 2 sor × 5 oszlop felülnézeti aréna (1–10. világ) |
| `palyak_11_20.jpg` | Pályák és arénák (11–20) | 2 sor × 5 oszlop felülnézeti aréna (11–20. világ) |
| `ellensegek_1.jpg` | Ellenségek (1–16) | 4 sor × 4 oszlop, világos háttér (chroma-key átlátszó PNG-re) |
| `ellensegek_2.jpg` | Ellenségek (17–32) | 4 sor × 4 oszlop, világos háttér (chroma-key átlátszó PNG-re) |
| `fobossok_1.jpg` | Főbossok (1–10) | 2 sor × 5 oszlop (Karamell Hentes → Banyaszörny Berta) |
| `fobossok_2.jpg` | Főbossok (11–20) | 2 sor × 5 oszlop (Annabella Baba → Süti-Sátán) |
| `fegyverek_1.jpg` | Fegyverarzenál I. (12 db) | 3 sor × 4 oszlop (közelharci fegyverek Gyakoritól Ultimátumig) |
| `fegyverek_2.jpg` | Fegyverarzenál II. (12 db) | 3 sor × 4 oszlop (távolsági és mágikus fegyverek) |
| `fegyverek_3.jpg` | Fegyverkatalógus III. (16 db) | 4 sor × 4 oszlop |
| `fegyverek_4.jpg` | Fegyverkatalógus IV. (16 db) | 4 sor × 4 oszlop |
| `fegyverek_5.jpg` | Fegyverkatalógus V. (16 db) | 4 sor × 4 oszlop |
| `fegyverek_6.jpg` | Fegyverkatalógus VI. (16 db) | 4 sor × 4 oszlop |
| `fegyverek_7.jpg` | Fegyverkatalógus VII. (16 db) | 4 sor × 4 oszlop (Legendás + 3 bónusz + Ultimátum csúcsfegyverek) |
| `felszerelesek_1.jpg` | Sisakok & Mellvértek (12 db) | 2 sor × 6 oszlop (6 sisak + 6 mellvért) |
| `felszerelesek_2.jpg` | Nadrágok, Cipők & Kincsek (12 db) | 2 sor × 6 oszlop (6 nadrág + 4 cipő + Aranyfog + Vérgyémánt) |
| `felszerelesek_3.jpg` | Felszereléskatalógus III. (16 db) | 4 sor × 4 oszlop (Sisakok) |
| `felszerelesek_4.jpg` | Felszereléskatalógus IV. (16 db) | 4 sor × 4 oszlop (Sisakok + Mellvértek) |
| `felszerelesek_5.jpg` | Felszereléskatalógus V. (16 db) | 4 sor × 4 oszlop (Mellvértek + Nadrágok) |
| `felszerelesek_6.jpg` | Felszereléskatalógus VI. (16 db) | 4 sor × 4 oszlop (Nadrágok + Cipők) |
| `felszerelesek_7.jpg` | Felszereléskatalógus VII. (16 db) | 4 sor × 4 oszlop (Cipők + Lélekszilánk + Vér-Láda) |

**Összesen:** 24 lap · 9 karakter (36 nézet) · 20 aréna · 32 ellenség · 20 Főboss · 104 fegyverikon · 104 felszerelés- és kincsikon.
