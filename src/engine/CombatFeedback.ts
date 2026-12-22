import type { ShotVoice } from './AudioSynth'
import { weapons100 } from '../data/weapons100.ts'

// A változó név helyett a stabil felszerelés-ID adja a hangszínt.
export function shotVoice(weaponId: number): ShotVoice {
  return weapons100[weaponId]?.soundFamily ?? 'magic'
}

export function lowHealthStrength(hp: number, max: number) {
  return max > 0 && hp > 0 && hp < max * 0.25 ? Math.min(1, 0.25 + 0.75 * (1 - (4 * hp) / max)) : 0
}

export function hitStopMilliseconds(
  critical: boolean,
  lethal: boolean,
  execution: boolean,
  boss: boolean,
) {
  if (execution || (lethal && boss)) return 60
  if (critical) return 45
  return lethal ? 30 : 0
}
