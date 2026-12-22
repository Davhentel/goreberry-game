// The first 32 enemy sprites and 20 bosses are original art. The subsequent
// regular foes are palette variants. Small bosses reuse the palette map, but
// each has a themed shield emblem shared by the arena and the journal.
// Commands use a 26px square viewport, with bold 2px glyphs.
export const miniCrestFrame = 'M13 1 24 6v10l-11 9L2 16V6Z'
const miniCrests = [
  // Nyalóka, építőkockák, varrat, spóra, fog.
  'M12 5a5 5 0 1 0 0 10 5 5 0 1 0 0-10 M12 9a1 1 0 1 0 0 2 M15 14l5 5',
  'M6 9 13 5l7 4v9l-7 4-7-4z M6 9l7 4 7-4 M13 13v9',
  'M6 6 20 20 M7 11l4-4 M11 15l4-4 M15 19l4-4',
  'M5 14q0-9 8-9t8 9Z M11 14l-2 7h8l-2-7 M8 10h1 M16 9h1',
  'M6 9q0-6 7-3 7-3 7 3l-2 10q-2 4-5-3-3 7-5 3z',
  // Sírásó, porondmester, karajkapitány, békalencse, fahéj.
  'M7 6h7v4h-7z M11 10l5 7 M13 19l3 2 5-6-4-3z',
  'M13 5q6-1 6 5 0 3-6 8-6-5-6-8 0-6 6-5 M13 18v4 M5 7l2-2 M19 7l2-2',
  'M7 7h14v8L11 14l-4 7-3-3 6-7H7Z M9 10h9',
  'M13 6 7 9 5 15l5 6 3-8 5 7 4-5-3-6Z M9 8l4 4 4-4',
  'M5 9q5-6 8-1 6-5 8 1l-5 12q-6 2-4-4l-3 4H5Z M9 10l8 3 M8 14l7 2',
  // Baba, lefolyó, mártír, hódara, vurstli.
  'M8 5h10l4 4-6 4v8h-6v-8L4 9Z M10 7h6',
  'M6 7h14v13H6Z M9 10h8 M9 13h8 M9 16h8',
  'M11 5h4v6h6v4h-6v7h-4v-7H5v-4h6Z',
  'M13 5v16 M5 9l16 8 M5 17l16-8 M9 6l4 4 4-4 M9 20l4-4 4 4',
  'M13 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14 M13 6v12 M6 12h14 M8 7l10 10 M8 17l10-10 M10 21h6',
  // Dűnefaló, sziréna, salak, hárfa, pokolcukrász.
  'M5 9q4-6 8 0t8 0 M5 14q4-6 8 0t8 0 M5 19q4-6 8 0t8 0',
  'M8 18V10a5 5 0 0 1 10 0v8Z M6 20h14 M13 4v3 M5 6l3 3 M21 6l-3 3',
  'M13 5l5 8 2-4q5 11-7 13-11-2-5-12l2 5Z M13 14l-2 5h4z',
  'M6 6q12 0 14 14H7Z M10 8v11 M13 10v9 M16 14v5',
  'M5 8l5 3 3-6 3 6 5-3-2 9H7Z M7 20h12 M10 14h6',
] as const

const variants = Array.from({ length: 52 }, (_, index) => {
  const id = index + 52
  const hue = 65 + ((id * 47) % 242)
  return {
    filter: 'hue-rotate(' + hue + 'deg) saturate(1.6)',
    badge: 'hsl(' + hue + ' 82% 73%)',
    crest: id >= 84 ? miniCrests[id - 84] : undefined,
  }
})

export function enemyVariant(id: number) {
  return variants[id - 52]
}
