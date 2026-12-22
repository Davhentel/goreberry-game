import { EvolutionEmblem } from './EvolutionEmblem'
import { SkillEmblem } from './SkillEmblem'
import { skillEmblems } from './emblemData'
import { optimizedAsset, isWebpAsset, itemData, items } from '../catalog'

// Item IDs follow SPEC.md. Artwork on the sheets is grouped by visual theme.
const weapons = [
  1, 2, 21, 22, 46, 47, 71, 72, 73, 91, 92, 93, 3, 4, 23, 24, 48, 49, 74, 75, 76, 94, 95, 96, 5, 8, 15,
  11, 26, 27, 29, 31, 50, 52, 55, 69, 77, 78, 85, 98, 6, 7, 9, 10, 12, 13, 14, 16, 17, 18, 19, 20, 25,
  28, 30, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 51, 53, 54, 56, 57, 58, 59, 60, 61, 62,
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
  const item = itemData[id]
  if (!item) return null
  const colors = ['#b0b8c4', '#2b8cff', '#a83cff', '#ff9900', '#ff1e42']
  const shapes = [
    '<path d="M20 50l29-30 9 2-1 10-28 26-9 12-9-9z"/>',
    '<path d="M17 56V37a19 19 0 0 1 38 0v19H43V46H17z"/>',
    '<path d="M14 24l16-9 6 9 6-9 16 9-5 15-6-4v24H25V35l-6 4z"/>',
    '<path d="M22 18h28l5 39-14 3-5-25-5 25-14-3z"/>',
    '<path d="M18 21h25l2 20 15 9v9H14z"/>',
  ]
  const fallback =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><circle cx="36" cy="36" r="31" fill="#281825"/><g stroke="#160b18" stroke-width="3" fill="' +
        colors[item.rarity] +
        '">' +
        shapes[item.slot] +
        '</g></svg>',
    )
  return (
    <img
      loading="lazy"
      className={
        'item-icon' + (['weapons/30', 'weapons/77', 'weapons/85'].includes(path) ? ' slender-weapon' : '')
      }
      src={optimizedAsset(path)}
      alt={items[id]}
      onError={(e) => {
        const img = e.currentTarget
        if (isWebpAsset(img.src)) img.src = optimizedAsset(path, 'png')
        else if (!img.src.startsWith('data:')) img.src = fallback
      }}
    />
  )
}

// Dedicated skill emblems take precedence over reused item art. The asset ID
// remains unchanged for every other skill and the existing evolution art.
export function SkillIcon({ id, skill, evolution }: { id: number; skill: number; evolution?: number }) {
  const emblem = skillEmblems[skill]
  return (
    <span
      aria-hidden
      className={'skill-icon ' + (evolution ? 'evolution-art' : emblem ? 'emblem-art' : id < 104 ? 'weapon-art' : 'armor-art')}
    >
      {evolution ? <EvolutionEmblem id={evolution} /> : emblem ? <SkillEmblem id={skill} /> : <ItemIcon id={id} />}
    </span>
  )
}
