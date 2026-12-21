export type Attack = 'fan' | 'ring' | 'charge' | 'leap' | 'beam' | 'pull' | 'cleave' | 'rain' | 'flood'
export type Biome = {
  name: string
  boss: string
  mini: string
  trap: string
  floor: string
  wall: string
  accent: string
  weather: string
  motif: string
  // One layout per room. Rosters reference stable journal ids.
  layouts: string
  roster: number[]
  miniPattern: Attack[]
  bossPattern: Attack[]
}
export const biomes: Biome[] = [
  {
    name: 'Vattacukor Mészárszék',
    boss: 'Karamell Hentes',
    mini: 'Nyalóka Nyúzó',
    trap: 'Húsdaráló lefolyó',
    floor: '#d78b9e',
    wall: '#9c365d',
    accent: '#ffd2aa',
    weather: 'cukorpor',
    motif: '♥',
    layouts: '0312487659',
    roster: [0, 1, 2, 52, 53],
    miniPattern: ['charge', 'fan'],
    bossPattern: ['cleave', 'ring', 'charge', 'flood'],
  },
  {
    name: 'Vidám Óvoda Romjai',
    boss: 'Marika Néni',
    mini: 'Kocka Kálmán',
    trap: 'Legó-mező',
    floor: '#ddac68',
    wall: '#247fad',
    accent: '#ffd34b',
    weather: 'papírfecni',
    motif: '★',
    layouts: '5210763894',
    roster: [3, 55, 25, 77, 54],
    miniPattern: ['leap', 'ring'],
    bossPattern: ['rain', 'fan', 'leap', 'charge'],
  },
  {
    name: 'Plüss Boncterem',
    boss: 'Franken-Plüss',
    mini: 'Dr. Varrat',
    trap: 'Defibrillátor-csempe',
    floor: '#82b7bc',
    wall: '#357080',
    accent: '#a1ffff',
    weather: 'szikra',
    motif: '✚',
    layouts: '3071298546',
    roster: [4, 5, 6, 56, 57, 58],
    miniPattern: ['beam', 'leap'],
    bossPattern: ['beam', 'ring', 'pull', 'rain'],
  },
  {
    name: 'Gombás Meseerdő',
    boss: 'Király-Galóca',
    mini: 'Spóraköpő Soma',
    trap: 'Spórafelhő',
    floor: '#426b70',
    wall: '#472865',
    accent: '#f386ff',
    weather: 'spóra',
    motif: '✤',
    layouts: '7316408529',
    roster: [7, 8, 59, 60, 6],
    miniPattern: ['pull', 'flood'],
    bossPattern: ['flood', 'ring', 'rain', 'pull'],
  },
  {
    name: 'Fogtündér Kamra',
    boss: 'Fogtündér Melinda',
    mini: 'Zománczabáló',
    trap: 'Fogorvosi fúró',
    floor: '#bbc1ba',
    wall: '#65738c',
    accent: '#e2ffe4',
    weather: 'fogpor',
    motif: '✧',
    layouts: '4681253079',
    roster: [9, 10, 61, 62, 57],
    miniPattern: ['charge', 'beam'],
    bossPattern: ['charge', 'beam', 'fan', 'cleave'],
  },
  {
    name: 'Cukormáz Temető',
    boss: 'Csont-Gróf Kálmán',
    mini: 'Sírásó Szilárd',
    trap: 'Csontkezek',
    floor: '#675272',
    wall: '#3d325e',
    accent: '#97ffd9',
    weather: 'lidércfény',
    motif: '†',
    layouts: '1862370495',
    roster: [11, 63, 28, 80, 68],
    miniPattern: ['rain', 'pull'],
    bossPattern: ['pull', 'rain', 'ring', 'leap'],
  },
  {
    name: 'Bohóc Cirkusz',
    boss: 'Kacagó Kázmér',
    mini: 'Porondmester Pötyi',
    trap: 'Lufi-akna',
    floor: '#e0ad74',
    wall: '#a02b43',
    accent: '#6ceaff',
    weather: 'konfetti',
    motif: '♦',
    layouts: '2507481693',
    roster: [12, 64, 25, 53, 77],
    miniPattern: ['ring', 'fan'],
    bossPattern: ['ring', 'leap', 'fan', 'rain'],
  },
  {
    name: 'Húsdaráló Farm',
    boss: 'Gép-Tehén 3000',
    mini: 'Karajkapitány',
    trap: 'Kombájn-pengék',
    floor: '#c29152',
    wall: '#78412f',
    accent: '#ffd874',
    weather: 'szalma',
    motif: '✹',
    layouts: '6421093857',
    roster: [13, 65, 2, 54, 26],
    miniPattern: ['charge', 'cleave'],
    bossPattern: ['charge', 'fan', 'cleave', 'beam'],
  },
  {
    name: 'Sav-Mocsár',
    boss: 'Kacsa-Király Károly',
    mini: 'Békalencse Béla',
    trap: 'Sav-gejzír',
    floor: '#78a65d',
    wall: '#376751',
    accent: '#d4ff4e',
    weather: 'savgőz',
    motif: '●',
    layouts: '3570184629',
    roster: [14, 66, 8, 60, 71],
    miniPattern: ['flood', 'fan'],
    bossPattern: ['flood', 'fan', 'pull', 'leap'],
  },
  {
    name: 'Mézeskalács Falu',
    boss: 'Banyaszörny Berta',
    mini: 'Fahéjas Fenevad',
    trap: 'Kemence',
    floor: '#c59378',
    wall: '#9d473b',
    accent: '#fff3d8',
    weather: 'liszt',
    motif: '✿',
    layouts: '4158207639',
    roster: [15, 67, 0, 52, 20],
    miniPattern: ['rain', 'charge'],
    bossPattern: ['rain', 'flood', 'charge', 'ring'],
  },
  {
    name: 'Baba-Klinika',
    boss: 'Annabella Baba',
    mini: 'Babaház Bárónő',
    trap: 'Porcelán-golyó',
    floor: '#deb1b1',
    wall: '#915979',
    accent: '#a4fff6',
    weather: 'vattapihe',
    motif: '✂',
    layouts: '7032456819',
    roster: [16, 17, 68, 69, 4],
    miniPattern: ['leap', 'pull'],
    bossPattern: ['leap', 'pull', 'beam', 'fan'],
  },
  {
    name: 'Szivárvány Csatorna',
    boss: 'Patkány-Császár',
    mini: 'Lefolyó Lajos',
    trap: 'Csatorna-áramlat',
    floor: '#687275',
    wall: '#42335e',
    accent: '#73ffac',
    weather: 'szappanbuborék',
    motif: '≈',
    layouts: '1387254069',
    roster: [18, 19, 70, 71, 14],
    miniPattern: ['pull', 'beam'],
    bossPattern: ['pull', 'flood', 'beam', 'charge'],
  },
  {
    name: 'Édesség Inkvizíció',
    boss: 'Szent Diabétesz',
    mini: 'Marcipán Mártír',
    trap: 'Cukor-lézer',
    floor: '#926581',
    wall: '#512960',
    accent: '#ff8bec',
    weather: 'tömjén',
    motif: '✟',
    layouts: '8075162349',
    roster: [20, 21, 72, 73, 31],
    miniPattern: ['beam', 'fan'],
    bossPattern: ['beam', 'fan', 'ring', 'rain'],
  },
  {
    name: 'Hógolyós Fagyasztó',
    boss: 'Télapó-Terminátor',
    mini: 'Hódara Herceg',
    trap: 'Jégcsap',
    floor: '#96c7dc',
    wall: '#4378a9',
    accent: '#cffaff',
    weather: 'hó',
    motif: '❄',
    layouts: '2840975316',
    roster: [22, 23, 74, 75, 5],
    miniPattern: ['rain', 'beam'],
    bossPattern: ['rain', 'beam', 'leap', 'ring'],
  },
  {
    name: 'Guillotine Vidámpark',
    boss: 'Guillotine-Körhinta',
    mini: 'Vurstli Vili',
    trap: 'Hullámvasút-kocsi',
    floor: '#846580',
    wall: '#522e52',
    accent: '#ff9961',
    weather: 'jegyszelvény',
    motif: '♠',
    layouts: '5016382749',
    roster: [24, 25, 76, 77, 12],
    miniPattern: ['cleave', 'leap'],
    bossPattern: ['cleave', 'charge', 'rain', 'fan'],
  },
  {
    name: 'Apokalipszis Sivatag',
    boss: 'Vér-Homokféreg',
    mini: 'Dűnefaló',
    trap: 'Futóhomok',
    floor: '#da8c63',
    wall: '#894440',
    accent: '#ffc486',
    weather: 'homok',
    motif: '☀',
    layouts: '3650218479',
    roster: [26, 78, 54, 63, 65],
    miniPattern: ['pull', 'charge'],
    bossPattern: ['pull', 'charge', 'leap', 'flood'],
  },
  {
    name: 'Neon-Kórterem',
    boss: 'Nagy Agy Üvegben',
    mini: 'Sziréna Sára',
    trap: 'Sokk-rács',
    floor: '#548897',
    wall: '#274368',
    accent: '#3dfff4',
    weather: 'neoncsík',
    motif: 'ϟ',
    layouts: '6041387529',
    roster: [27, 28, 79, 80, 17],
    miniPattern: ['beam', 'ring'],
    bossPattern: ['beam', 'pull', 'ring', 'cleave'],
  },
  {
    name: 'Lávakatlan',
    boss: 'Láva-Bárány',
    mini: 'Salak Szultán',
    trap: 'Láva-gejzír',
    floor: '#734141',
    wall: '#452032',
    accent: '#ff8b34',
    weather: 'pernye',
    motif: '▲',
    layouts: '8215076349',
    roster: [29, 81, 67, 74, 13],
    miniPattern: ['flood', 'cleave'],
    bossPattern: ['flood', 'rain', 'cleave', 'charge'],
  },
  {
    name: 'Mészáros Mennyország',
    boss: 'Főangyal Gábriel',
    mini: 'Hárfás Hóhér',
    trap: 'Fényoszlop',
    floor: '#b7cfd5',
    wall: '#947254',
    accent: '#fff5a9',
    weather: 'aranytoll',
    motif: '✦',
    layouts: '1425780369',
    roster: [30, 31, 82, 83, 21],
    miniPattern: ['ring', 'beam'],
    bossPattern: ['ring', 'beam', 'rain', 'pull'],
  },
  {
    name: 'Süti-Sátán Trónterme',
    boss: 'SÜTI-SÁTÁN',
    mini: 'Pokolcukrász',
    trap: 'Vérrúnák',
    floor: '#983f4c',
    wall: '#4e172b',
    accent: '#ffc25a',
    weather: 'parázs',
    motif: '⛧',
    layouts: '7853216049',
    roster: [81, 83, 73, 64, 29, 15],
    miniPattern: ['cleave', 'rain'],
    bossPattern: ['rain', 'cleave', 'beam', 'flood', 'charge', 'ring'],
  },
]
export type RunMode = 'campaign' | 'daily' | 'endless'
const campaignFinalLevel = 500
const throneRoomIndex = 19
export const worldIndex = (level: number, mode: RunMode = 'campaign') =>
  mode === 'campaign' && level === campaignFinalLevel
    ? throneRoomIndex
    : Math.floor((level - 1) / 10) % biomes.length
export const trials = [
  'Vérszomj • 35%-kal gyorsabb ellenfelek',
  'Csapdaeső • kétszer sűrűbb veszélyek',
  'Vasbőr • 50%-kal több ellenséges ÉP',
  'Szélvész • 40%-kal gyorsabb ellenséges lövedékek',
]
export function daily(date = new Date()) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  const seed = Math.imul(day, 2654435761) >>> 0
  return { day, world: seed % 20, mutator: (seed >>> 16) % trials.length }
}
export const difficulty = (n: number) =>
  n <= 200 ? 'NORMÁL' : n <= 350 ? 'RÉMLÁTOMÁS' : 'POKOLI HÚSDARÁLÓ'
export function encounter(n: number, mode: RunMode = 'campaign') {
  const room = 1 + ((n - 1) % 10),
    world = worldIndex(n, mode),
    biome = biomes[world]
  const endless = mode === 'endless',
    campaign = mode === 'campaign'
  const nightmare = campaign && n > 200 && n <= 350,
    hell = campaign && n > 350
  const mini = room === 5 && !endless,
    boss = room === 10 && !endless
  const elite = room === 9 && !endless,
    chaos = room >= 6 && room <= 8
  const scale = hell
    ? (1 + 349 * 0.025) * 1.015 ** (n - 350)
    : 1 + ((campaign || endless ? n : room) - 1) * 0.025
  return {
    biome,
    world,
    room,
    // Endless carries the same props and hazards through all ten waves of a biome.
    layout: Number(biome.layouts[endless ? 0 : room - 1]),
    nightmare,
    hell,
    mini,
    boss,
    elite,
    chaos,
    scale,
    waves: mini || boss ? 1 : chaos ? 4 : 3,
    bosses: mini && hell ? 2 : 1,
    phases: boss && (hell || n === 200) ? 3 : boss || mini ? 2 : 1,
    ultimate: nightmare ? 0.04 : 0.02,
    title: mini ? biome.mini : boss ? biome.boss : elite ? 'Elit Előszoba' : chaos ? 'Káosz' : 'Ostrom',
  }
}
export type Encounter = ReturnType<typeof encounter>
export function waveIds(room: Encounter, wave: number, endless = false) {
  if (room.boss || room.mini) return Array<number>(room.bosses).fill((room.mini ? 84 : 32) + room.world)
  const roster = room.biome.roster
  const count = endless
    ? Math.min(20, 4 + Math.floor(wave / 3))
    : 3 + wave + (room.chaos || room.elite ? 2 : 0)
  return Array.from({ length: count }, (_, i) => roster[(room.room + wave + i - 2) % roster.length])
}
