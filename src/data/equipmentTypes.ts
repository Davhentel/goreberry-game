export type GearStat =
  'hp' | 'attack' | 'crit' | 'critDamage' | 'rate' | 'speed' | 'armor' | 'dodge' | 'leech'
export type GearPassiveKind =
  'bleed' | 'burn' | 'shock' | 'poison' | 'freeze' | 'burst' | 'guard' | 'heal' | 'pierce' | 'rapid'
export type GearDefinition = {
  id: number
  name: string
  slot: 0 | 1 | 2 | 3 | 4
  rarity: 0 | 1 | 2 | 3 | 4
  stats: Partial<Record<GearStat, number>>
  passive: { kind: GearPassiveKind; power: number }
  set?: number
}
export const statNames: Record<GearStat, string> = {
  hp: 'ÉP',
  attack: 'Támadás',
  crit: 'Kritikus esély',
  critDamage: 'Kritikus sebzés',
  rate: 'Támadási sebesség',
  speed: 'Mozgási sebesség',
  armor: 'Páncél',
  dodge: 'Kitérés',
  leech: 'Életelszívás',
}
export const passiveNames: Record<GearPassiveKind, string> = {
  bleed: 'Vérzés',
  burn: 'Égés',
  shock: 'Áramütés',
  poison: 'Mérgezés',
  freeze: 'Fagyasztás',
  burst: 'Területi robbanás',
  guard: 'Védelem',
  heal: 'Gyógyulás',
  pierce: 'Áthatolás',
  rapid: 'Gyors lövés',
}
