import { skills100 } from '../data/skills100.ts'
import { evolutions15 } from '../data/evolutions15.ts'

export const cards = [...skills100, ...evolutions15]
export type Card = (typeof cards)[number]
export type Ability = Card['key']
// The first rank has the largest effect; later ranks add smaller increments.
export function chances(lucky: number | boolean = 0, nightmare = false) {
  const level = Math.max(0, Math.min(5, Number.isFinite(Number(lucky)) ? Math.floor(Number(lucky)) : 0))
  const bonus = level > 0 ? 1 + (level - 1) / 4 : 0
  const weights = [44 - 5 * bonus, 30 + 2 * bonus, 16 + bonus, 8 + bonus, 2 + bonus]
  if (nightmare) {
    weights[0] -= weights[4]
    weights[4] *= 2
  }
  return weights
}
export const bloodPrice = (hp: number) => Math.ceil((hp * 15) / 100)
// Room supplies its encounter number, or the completed wave in the endless arena.
export const goldPrice = (room: number) =>
  100 * (Number.isFinite(room) ? Math.min(500, Math.max(1, Math.floor(room))) : 1)

// One instance per run, including consecutive rooms. The save never owns it.
export class SkillSystem {
  private levels = new Uint8Array(cards.length + 1)
  readonly power = Object.fromEntries(cards.map((c) => [c.key, 0])) as Record<Ability, number>
  total = 0
  hpFactor = 1
  private minimum = 0
  rewindsUsed = 0
  immortalUsed = false
  choices: Card[] = []
  rerolled = false
  private weights: number[] = []
  private random: () => number

  readonly profileId: string
  constructor(random = Math.random, profileId = '') {
    this.random = random
    this.profileId = profileId
  }
  level(id: number) {
    return this.levels[id] ?? 0
  }
  maxed(id: number) {
    return this.level(id) >= cards[id - 1].max
  }
  grant(id: number) {
    const card = cards[id - 1]
    if (!card || this.maxed(id)) return false
    this.power[card.key] = card.value(++this.levels[id])
    this.total++
    return true
  }
  get ready() {
    return evolutions15.filter((c) => !this.maxed(c.id) && c.parents.every((id) => this.maxed(id)))
  }
  private draw(previous: Card[]) {
    const result: Card[] = this.ready.slice(0, 3)
    const available = skills100.filter((c) => c.tier >= this.minimum && !this.maxed(c.id))
    const fresh = available.filter((c) => !previous.includes(c))
    // With very few cards left, include every fresh option before reusing a previous offer.
    const scarce = fresh.length < 3 - result.length
    if (scarce) result.push(...fresh)
    const pool = scarce ? available.filter((c) => previous.includes(c)) : fresh
    const tiers = this.weights.map((_, i) => pool.filter((c) => c.tier === i))
    while (result.length < 3) {
      // Weight the non-empty tiers, then draw uniformly without replacement.
      const sum = tiers.reduce((s, t, i) => s + (t.length ? this.weights[i] : 0), 0)
      if (!sum) break
      let r = this.random() * sum
      for (const [i, tier] of tiers.entries()) {
        if (!tier.length) continue
        r -= this.weights[i]
        if (r < 0) {
          result.push(tier.splice(Math.floor(this.random() * tier.length), 1)[0])
          break
        }
      }
    }
    return result
  }
  offer(min: number, max: number) {
    const available = skills100.filter((c) => c.tier >= min && c.tier <= max && !this.maxed(c.id))
    return available[Math.floor(this.random() * available.length)]
  }
  begin(lucky: number | boolean, minimum = 0, nightmare = false) {
    this.minimum = minimum
    this.weights = chances(lucky, nightmare)
    this.rerolled = false
    this.choices = this.draw([])
    return this.choices.length > 0
  }
  get canReroll() {
    return (
      !this.rerolled &&
      this.choices.some((c) => c.tier !== 5) &&
      skills100.some((c) => c.tier >= this.minimum && !this.maxed(c.id) && !this.choices.includes(c))
    )
  }
  reroll(blood: boolean, room: number, hp: number, gold: number) {
    if (!this.canReroll) return
    const cost = { gold: blood ? 0 : goldPrice(room), hp: blood ? bloodPrice(hp) : 0 }
    if (hp <= cost.hp || gold < cost.gold) return
    this.choices = this.draw(this.choices)
    this.rerolled = true
    return cost
  }
  choose(id: number) {
    if (!this.choices.some((c) => c.id === id) || !this.grant(id)) return false
    this.choices = []
    return true
  }
}
