import { weapons100 } from './data/weapons100'
import { armors100 } from './data/armors100'
import { talents12 } from './data/talents12'
import { biomes } from './data/biomes20'
export { worldIndex } from './data/biomes20'
export const worlds = biomes.map((b) => [b.name, b.boss])
export { heroes } from './data/characters'
export const weapons = weapons100.map((i) => i.name)
export const armors = armors100.map((i) => i.name)
export const talents = talents12.map((t) => [t.name, t.description])
export const itemData = [...weapons100, ...armors100]
export const items = itemData.map((i) => i.name)
export const slots = ['Fegyver', 'Sisak', 'Mellvért', 'Nadrág', 'Cipő']
export const slot = (id: number) => itemData[id]?.slot ?? -1
export const rarity = (id: number) => itemData[id]?.rarity ?? 0
export const ranks = ['Gyakori', 'Ritka', 'Epikus', 'Legendás', 'Ultimátum']
export const asset = (path: string) => import.meta.env.BASE_URL + 'assets/' + path
export const heroImage = (i: number, view = 'front') =>
  asset('characters/' + (i + 1) + '-' + view + '.png')
