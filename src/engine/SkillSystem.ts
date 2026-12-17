import { skills100 } from '../data/skills100.ts'
import { evolutions15 } from '../data/evolutions15.ts'

export const cards = [...skills100, ...evolutions15]
export type Card = (typeof cards)[number]
export type Ability = Card['key']
export const chances = (lucky: boolean) => (lucky ? [39, 32, 17, 9, 3] : [44, 30, 16, 8, 2])
export const bloodPrice = (hp: number) => Math.ceil((hp * 15) / 100)
export const goldPrice = (room: number) => 100 * room

// One instance per run, including consecutive rooms. The save never owns it.
export class SkillSystem {
  private levels = new Uint8Array(cards.length + 1)
  readonly power = Object.fromEntries(cards.map((c) => [c.key, 0])) as Record<Ability, number>
  total = 0
  rewindsUsed = 0
  immortalUsed = false
  choices: Card[] = []
  rerolled = false
  private weights: number[] = []
  private random: () => number

  constructor(random = Math.random) {
    this.random = random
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
    const available = skills100.filter((c) => !this.maxed(c.id))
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
  begin(lucky: boolean) {
    this.weights = chances(lucky)
    this.rerolled = false
    this.choices = this.draw([])
    return this.choices.length > 0
  }
  get canReroll() {
    return (
      !this.rerolled &&
      this.choices.some((c) => c.tier !== 5) &&
      skills100.some((c) => !this.maxed(c.id) && !this.choices.includes(c))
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
