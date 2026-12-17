import { biomes } from './biomes20.ts'
export const behaviors = {
  melee: 'Közelharcos',
  jump: 'Ugráló',
  burst: 'Önrobbantó',
  dig: 'Föld alatti',
  shoot: 'Lövész',
  sniper: 'Mesterlövész',
  pull: 'Rántó',
}
export type Behavior = keyof typeof behaviors
type Species = {
  name: string
  ai: Behavior
  speed: number
  health: number
  skin: number
  rank: 'normal' | 'mini' | 'boss'
}
const regular: Species[] = [
  { name: 'Gumimaci-zombi', ai: 'melee', speed: 68, health: 1.0, skin: 0, rank: 'normal' },
  { name: 'Vattacukor nyuszi', ai: 'jump', speed: 57, health: 1.04, skin: 1, rank: 'normal' },
  { name: 'Guruló húsgombóc', ai: 'burst', speed: 93, health: 0.77, skin: 2, rank: 'normal' },
  { name: 'Kocka-gólem', ai: 'melee', speed: 74, health: 1.14, skin: 3, rank: 'normal' },
  { name: 'Félbevarrt mackó', ai: 'melee', speed: 81, health: 1.18, skin: 4, rank: 'normal' },
  { name: 'Szikés pingvin', ai: 'jump', speed: 55, health: 1.0, skin: 5, rank: 'normal' },
  { name: 'Gombszemű polip', ai: 'pull', speed: 54, health: 1.04, skin: 6, rank: 'normal' },
  { name: 'Gomba-törpe', ai: 'dig', speed: 65, health: 1.09, skin: 7, rank: 'normal' },
  { name: 'Húsevő tulipán', ai: 'shoot', speed: 57, health: 1.14, skin: 8, rank: 'normal' },
  { name: 'Szárnyas szuvas fog', ai: 'shoot', speed: 49, health: 1.18, skin: 9, rank: 'normal' },
  { name: 'Fogszabályzó-pók', ai: 'pull', speed: 52, health: 1.0, skin: 10, rank: 'normal' },
  { name: 'Csont-csivava', ai: 'dig', speed: 63, health: 1.04, skin: 11, rank: 'normal' },
  { name: 'Pszicho-bohóc', ai: 'jump', speed: 59, health: 1.09, skin: 12, rank: 'normal' },
  { name: 'Láncfűrészes malac', ai: 'melee', speed: 69, health: 1.14, skin: 13, rank: 'normal' },
  { name: 'Savköpő kacsa', ai: 'shoot', speed: 54, health: 1.18, skin: 14, rank: 'normal' },
  { name: 'Kannibál mézeskalács', ai: 'burst', speed: 79, health: 0.68, skin: 15, rank: 'normal' },
  { name: 'Póklábú babafej', ai: 'shoot', speed: 53, health: 1.04, skin: 16, rank: 'normal' },
  { name: 'Ollós nővérke', ai: 'jump', speed: 64, health: 1.09, skin: 17, rank: 'normal' },
  { name: 'Nindzsa patkány', ai: 'dig', speed: 67, health: 1.14, skin: 18, rank: 'normal' },
  { name: 'Vécészörny', ai: 'burst', speed: 92, health: 0.86, skin: 19, rank: 'normal' },
  { name: 'Pap-pillecukor', ai: 'pull', speed: 47, health: 1.0, skin: 20, rank: 'normal' },
  { name: 'Ostya-lovag', ai: 'melee', speed: 80, health: 1.04, skin: 21, rank: 'normal' },
  { name: 'Pszicho-hóember', ai: 'sniper', speed: 36, health: 0.92, skin: 22, rank: 'normal' },
  { name: 'Pingvin kommandós', ai: 'burst', speed: 90, health: 0.82, skin: 23, rank: 'normal' },
  { name: 'Dodzsem-őrült', ai: 'jump', speed: 53, health: 1.18, skin: 24, rank: 'normal' },
  { name: 'Őrült hörcsög', ai: 'melee', speed: 78, health: 1.0, skin: 25, rank: 'normal' },
  { name: 'Öklű kaktusz', ai: 'burst', speed: 81, health: 0.73, skin: 26, rank: 'normal' },
  { name: 'Fecskendő-zombi', ai: 'sniper', speed: 41, health: 0.92, skin: 27, rank: 'normal' },
  { name: 'Röntgen-csontváz', ai: 'shoot', speed: 47, health: 1.14, skin: 28, rank: 'normal' },
  { name: 'Láva-kisördög', ai: 'melee', speed: 76, health: 1.18, skin: 29, rank: 'normal' },
  { name: 'Géppuskás kerub', ai: 'shoot', speed: 46, health: 1.0, skin: 30, rank: 'normal' },
  { name: 'Sokszemű szeráf', ai: 'sniper', speed: 39, health: 0.88, skin: 31, rank: 'normal' },
  { name: 'Ragacsos medverém', ai: 'pull', speed: 56, health: 1.09, skin: 0, rank: 'normal' },
  { name: 'Pattogó puszedli', ai: 'dig', speed: 67, health: 1.14, skin: 1, rank: 'normal' },
  { name: 'Bélgolyó', ai: 'melee', speed: 81, health: 1.18, skin: 2, rank: 'normal' },
  { name: 'Építőkocka-óriás', ai: 'dig', speed: 66, health: 1.0, skin: 3, rank: 'normal' },
  { name: 'Gombgránátos', ai: 'burst', speed: 91, health: 0.73, skin: 4, rank: 'normal' },
  { name: 'Jéghideg sebész', ai: 'sniper', speed: 36, health: 0.92, skin: 5, rank: 'normal' },
  { name: 'Csápakna', ai: 'burst', speed: 90, health: 0.82, skin: 6, rank: 'normal' },
  { name: 'Spórapuska', ai: 'shoot', speed: 49, health: 1.18, skin: 7, rank: 'normal' },
  { name: 'Hagymaszörny', ai: 'melee', speed: 78, health: 1.0, skin: 8, rank: 'normal' },
  { name: 'Zápfogvadász', ai: 'sniper', speed: 34, health: 0.88, skin: 9, rank: 'normal' },
  { name: 'Drótfogú atka', ai: 'jump', speed: 59, health: 1.09, skin: 10, rank: 'normal' },
  { name: 'Sírgödörkopó', ai: 'jump', speed: 51, health: 1.14, skin: 11, rank: 'normal' },
  { name: 'Konfettiköpő', ai: 'shoot', speed: 54, health: 1.18, skin: 12, rank: 'normal' },
  { name: 'Disznótorpedó', ai: 'burst', speed: 79, health: 0.68, skin: 13, rank: 'normal' },
  { name: 'Mérges réce', ai: 'burst', speed: 86, health: 0.73, skin: 14, rank: 'normal' },
  { name: 'Fahéjcsapda', ai: 'dig', speed: 75, health: 1.09, skin: 15, rank: 'normal' },
  { name: 'Rugós porcelánbaba', ai: 'jump', speed: 56, health: 1.14, skin: 16, rank: 'normal' },
  { name: 'Műtős Margit', ai: 'pull', speed: 55, health: 1.18, skin: 17, rank: 'normal' },
  { name: 'Csatornalövész', ai: 'sniper', speed: 37, health: 0.83, skin: 18, rank: 'normal' },
  { name: 'Dugulásdémon', ai: 'shoot', speed: 58, health: 1.04, skin: 19, rank: 'normal' },
  { name: 'Prédikátor Praliné', ai: 'dig', speed: 65, health: 1.09, skin: 20, rank: 'normal' },
  { name: 'Karamellpajzs', ai: 'jump', speed: 61, health: 1.14, skin: 21, rank: 'normal' },
  { name: 'Jégbombóc', ai: 'burst', speed: 82, health: 0.86, skin: 22, rank: 'normal' },
  { name: 'Hóágyús őrmester', ai: 'melee', speed: 78, health: 1.0, skin: 23, rank: 'normal' },
  { name: 'Roncsderbi Rudi', ai: 'shoot', speed: 48, health: 1.04, skin: 24, rank: 'normal' },
  { name: 'Vakondhörcsög', ai: 'dig', speed: 70, health: 1.09, skin: 25, rank: 'normal' },
  { name: 'Tüsketüzér', ai: 'shoot', speed: 47, health: 1.14, skin: 26, rank: 'normal' },
  { name: 'Injekciós lidérc', ai: 'pull', speed: 50, health: 1.18, skin: 27, rank: 'normal' },
  { name: 'Fáziscsontváz', ai: 'dig', speed: 61, health: 1.0, skin: 28, rank: 'normal' },
  { name: 'Tűzköpet', ai: 'sniper', speed: 39, health: 0.88, skin: 29, rank: 'normal' },
  { name: 'Íjász angyalka', ai: 'jump', speed: 64, health: 1.09, skin: 30, rank: 'normal' },
  { name: 'Pokolpásztor', ai: 'pull', speed: 48, health: 1.14, skin: 31, rank: 'normal' },
]
// IDs 0–51 are already present in version 1 saves.
export const enemies: Species[] = [
  ...regular.slice(0, 32),
  ...biomes.map((b, i): Species => ({
    name: b.boss,
    ai: 'shoot',
    rank: 'boss',
    speed: 43 + (i % 6) * 3,
    health: 14 + (i % 4),
    skin: i,
  })),
  ...regular.slice(32),
  ...biomes.map((b, i): Species => ({
    ...regular[b.roster[0] >= 52 ? b.roster[0] - 20 : b.roster[0]],
    name: b.mini,
    rank: 'mini',
    speed: 58 + (i % 5) * 4,
    health: 7 + (i % 3),
  })),
]
export const enemyAsset = (id: number) =>
  (enemies[id].rank === 'boss' ? 'bosses/' : 'enemies/') + (enemies[id].skin + 1) + '.png'
