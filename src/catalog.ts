import { weapons100 } from './data/weapons100'
import { armors100 } from './data/armors100'
import { talents12 } from './data/talents12'
import { biomes } from './data/biomes20'
import { ART_VERSION } from './data/assetVersion'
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
// Only the new renditions carry a version. The original, unchanged boss and
// special combat masks keep their existing URLs.
export const optimizedAsset = (stem: string, format: 'webp' | 'png' = 'webp') =>
  asset(`${stem}.${format}?v=${ART_VERSION}`)
export const isWebpAsset = (url: string) => /\.webp(?:\?|$)/.test(url)
export const heroImage = (i: number, view = 'front', format: 'webp' | 'png' = 'webp') =>
  view === 'action-combat'
    ? asset(`characters/${i + 1}-${view}.png`)
    : optimizedAsset(`characters/${i + 1}-${view}`, format)
export const heroThumbnail = (i: number, format: 'webp' | 'png' = 'webp') =>
  optimizedAsset(`characters/thumbs/${i + 1}`, format)
