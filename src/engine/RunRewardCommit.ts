import type { Save } from '../store/gameStore'
import { creditCurrency, type CurrencyReward } from './LootReward'

export type PendingRunCommit = Readonly<{
  commitId: string
  won: boolean
  ended: boolean
  cleared: number
  maxDps: number
  reward: CurrencyReward
}>

export function newCommitId() {
  return (
    'room-' +
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2))
  )
}

/** Called only on the fresh locked draft. Balance, progress and receipt share one write. */
export function commitRunReward(s: Save, pending: PendingRunCommit, record: () => void): CurrencyReward {
  if (Object.prototype.hasOwnProperty.call(s.runCommits, pending.commitId))
    return { ...s.runCommits[pending.commitId] }
  record()
  const credit = creditCurrency(s, pending.reward)
  s.runCommits[pending.commitId] = { ...credit }
  return credit
}
