import { itemData } from '../catalog'
import { addItem, MAX_CURRENCY, type Save } from '../store/gameStore'

const lootPools = Array.from({ length: 5 }, (_, tier) =>
  itemData.filter((item) => item.rarity === tier).map((item) => item.id),
)

export type CurrencyReward = { gold: number; gems: number; shards: number }
export type LootReward =
  { kind: 'none' } | { kind: 'item'; id: number } | { kind: 'converted'; credit: CurrencyReward }

/** Pure preview of the exact credit operation, without changing any balance. */
export function previewCurrency(s: Save, reward: CurrencyReward): CurrencyReward {
  const credited = { gold: 0, gems: 0, shards: 0 }
  for (const key of ['gold', 'gems', 'shards'] as const)
    credited[key] = Math.min(Math.max(0, MAX_CURRENCY - s[key]), reward[key])
  return credited
}
/** Mutate only the latest locked save. Return the amounts that actually fit. */
export function creditCurrency(s: Save, reward: CurrencyReward): CurrencyReward {
  const credited = previewCurrency(s, reward)
  for (const key of ['gold', 'gems', 'shards'] as const) s[key] += credited[key]
  return credited
}

/** A selected rarity is unchanged; full stacks are excluded before item selection. */
export function grantCombatLoot(s: Save, tier: number, rng = Math.random): LootReward {
  const pool = lootPools[tier]
  if (!pool?.length) return { kind: 'none' }
  const available = pool.filter((id) => s.quantities[id] < 999)
  if (available.length) {
    const id = available[Math.floor(rng() * available.length)]
    return addItem(s, id).applied ? { kind: 'item', id } : { kind: 'none' }
  }
  // The same value as dismantling one item of this rarity. No item is created.
  return {
    kind: 'converted',
    credit: creditCurrency(s, { gold: 12 * (tier + 1), gems: 0, shards: 3 * (tier + 1) }),
  }
}
