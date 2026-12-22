import { getState, MAX_CURRENCY, trackPendingSave, update, type Save } from '../store/gameStore'
import { grantCombatLoot, type LootReward } from './LootReward'

export type CombatKill = {
  id: number
  tier: number
  x: number
  y: number
  // Sample only when a loot choice actually needs randomness. If the durable
  // write fails and is retried, do not roll a different reward.
  roll?: number
}

/** Recheck every stack on the latest locked draft, in the original kill order. */
export function applyCombatKillBatch(
  save: Save,
  kills: readonly CombatKill[],
  random = Math.random,
): LootReward[] {
  return kills.map((kill) => {
    save.journal[kill.id] = Math.min(MAX_CURRENCY, save.journal[kill.id] + 1)
    return grantCombatLoot(save, kill.tier, () => (kill.roll ??= random()))
  })
}

type Writer = typeof update

/**
 * One microtask at the end of the simulation's synchronous call stack groups
 * all its kills (including chained effects and accelerated physics steps).
 * A navigation/room boundary can drain that queue immediately, without
 * waiting for the next RAF. New arrivals while waiting for Web Locks form
 * the next group. Failed writes leave the group in order for explicit retry.
 */
export class CombatLootBatch {
  private queue: CombatKill[] = []
  private scheduled = false
  private draining?: Promise<boolean>
  readonly profileId: string
  private readonly committed: (kill: CombatKill, loot: LootReward) => void
  private readonly failed: () => void
  private readonly write: Writer
  private readonly profile: () => string

  constructor(
    profileId: string,
    committed: (kill: CombatKill, loot: LootReward) => void,
    failed: () => void = () => {},
    write: Writer = update,
    profile: () => string = () => getState().profile,
  ) {
    this.profileId = profileId
    this.committed = committed
    this.failed = failed
    this.write = write
    this.profile = profile
  }

  get pending(): boolean {
    return this.queue.length > 0 || this.draining !== undefined
  }

  enqueue(kill: CombatKill) {
    if (this.profile() !== this.profileId) return
    this.queue.push(kill)
    this.schedule()
  }

  private schedule() {
    if (this.scheduled || this.draining || !this.queue.length) return
    this.scheduled = true
    void trackPendingSave(Promise.resolve().then(() => {
      this.scheduled = false
      return this.flush()
    }))
  }

  flush(): Promise<boolean> {
    if (this.draining) return this.draining
    if (!this.queue.length) return Promise.resolve(true)
    const task = trackPendingSave(this.drain())
    this.draining = task
    void task.then((ok) => {
      if (this.draining === task) this.draining = undefined
      // Do not spin-retry a failing disk. A subsequent kill or explicit
      // boundary can retry; the room's failure handler pauses the fight.
      if (ok) this.schedule()
    })
    return task
  }

  private async drain(): Promise<boolean> {
    while (this.queue.length) {
      if (this.profile() !== this.profileId) {
        this.queue = []
        return false
      }
      const batch = this.queue.splice(0)
      let rewards: LootReward[] | undefined
      // update() verifies the persisted profile, re-reads both copies and
      // commits journal + all item/conversion rewards in one Web Lock.
      const saved = await this.write((save) => {
        rewards = applyCombatKillBatch(save, batch)
      }, this.profileId)
      if (!saved || !rewards) {
        if (this.profile() === this.profileId) {
          this.queue = batch.concat(this.queue)
          this.failed()
        } else this.queue = []
        return false
      }
      if (this.profile() !== this.profileId) {
        this.queue = []
        return false
      }
      // Never publish speculative drops, even if the draft had loot.
      for (let i = 0; i < batch.length; i++) this.committed(batch[i], rewards[i])
    }
    return true
  }
}
