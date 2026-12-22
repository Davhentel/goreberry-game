import { asset, itemData, ranks, rarity, slots, slot } from '../catalog'
import { passiveNames, statNames, type GearStat } from '../data/equipmentTypes'
import { formatStatNumber } from '../data/statFormat'
import { ItemIcon } from '../graphics/IconRegistry'
import type { Save } from '../store/gameStore'
import './phase5.css'

export function Currency({ type, amount }: { type: 'gold' | 'gems' | 'shards'; amount: number }) {
  const [icon, label] = {
    gold: ['tooth', 'Aranyfog'],
    gems: ['gem', 'Vérgyémánt'],
    shards: ['shard', 'Lélekszilánk'],
  }[type]
  return (
    <span className="gear-currency">
      <img alt="" src={asset('ui/' + icon + '.png')} />
      <span className="gear-currency-text">
        {amount.toLocaleString('hu-HU')} <span className="gear-currency-name">{label}</span>
      </span>
    </span>
  )
}

export function GearDetails({
  id,
  save,
  compact = false,
}: {
  id: number
  save: Save
  compact?: boolean
}) {
  const data = itemData[id]
  if (!data) return null
  const level = save.upgrades[id]
  const percentStats = new Set<GearStat>(['crit', 'critDamage', 'rate', 'speed', 'dodge', 'leech'])
  return (
    <>
      <small className="gear-rarity">
        {ranks[rarity(id)]} · {slots[slot(id)]}
      </small>
      <span className={'gear-art' + (level > 10 ? ' gear-forged' : '')}>
        <ItemIcon id={id} />
      </span>
      <h3>
        {data.name}
        {level ? ' +' + level : ''}
      </h3>
      {!compact && (
        <>
          <ul className="gear-stats" aria-label="Alapértékek">
            {(Object.entries(data.stats) as [GearStat, number][]).map(([key, value]) => (
              <li key={key}>
                {value > 0 ? '+' : ''}
                {formatStatNumber(value)}
                {percentStats.has(key) ? '%' : ''} {statNames[key]}
              </li>
            ))}
          </ul>
          <small className="gear-passive">{passiveNames[data.passive.kind]}</small>
        </>
      )}
    </>
  )
}
