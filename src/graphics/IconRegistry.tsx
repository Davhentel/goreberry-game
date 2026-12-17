import { asset, items } from '../catalog'

// Item IDs follow SPEC.md. Artwork on the sheets is grouped by visual theme.
const weapons = [
  1, 2, 21, 22, 46, 47, 71, 72, 73, 91, 92, 93, 3, 4, 23, 24, 49, 50, 74, 75, 76, 94, 95, 96, 5, 8, 13,
  11, 26, 27, 29, 31, 51, 52, 55, 69, 77, 78, 85, 98, 6, 7, 9, 10, 12, 14, 15, 16, 17, 18, 19, 20, 25,
  28, 30, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 48, 53, 54, 56, 57, 58, 59, 60, 61, 62,
  63, 64, 65, 66, 67, 68, 70, 79, 80, 81, 82, 83, 84, 86, 87, 88, 89, 90, 101, 102, 103, 97, 99, 100,
  104,
]
const armors = [
  1, 6, 11, 12, 18, 23, 26, 31, 36, 42, 43, 48, 51, 56, 61, 66, 67, 73, 76, 82, 86, 98, 0, 0, 2, 3, 4, 5,
  7, 8, 9, 10, 13, 14, 15, 16, 17, 19, 20, 21, 22, 24, 25, 27, 28, 29, 30, 32, 33, 34, 35, 37, 38, 39,
  40, 41, 44, 45, 46, 47, 49, 50, 52, 53, 54, 55, 57, 58, 59, 60, 62, 63, 64, 65, 68, 69, 70, 71, 72, 74,
  75, 77, 78, 79, 80, 81, 83, 84, 85, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 99, 100, 0, 0,
]

export function ItemIcon({ id }: { id: number }) {
  const path =
    id < 104 ? 'weapons/' + (weapons.indexOf(id + 1) + 1) : 'armors/' + (armors.indexOf(id - 103) + 1)
  return <img loading="lazy" className="item-icon" src={asset(path + '.png')} alt={items[id]} />
}

// Hide the printed item name and rarity when reusing the central drawing on a skill card.
export function SkillIcon({ id }: { id: number }) {
  return (
    <span aria-hidden className={'skill-icon ' + (id < 104 ? 'weapon-art' : 'armor-art')}>
      <ItemIcon id={id} />
    </span>
  )
}
