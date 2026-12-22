import type { EconomyResult } from '../store/economyResult'
import { audioSynth, type AudioCue } from './AudioSynth'

const silentReasons = new Set([
  'no_change',
  'already_applied',
  'already_equipped',
  'already_unequipped',
  'already_claimed',
  'stale_profile',
])

/** Call after a user's attempted transaction, never from a storage listener or render. */
export function economyAudio(
  result: EconomyResult,
  success: AudioCue,
  play: (cue: AudioCue) => void = (cue) => audioSynth.play(cue),
): void {
  if (result.saved && result.applied) play(success)
  else if (!silentReasons.has(result.reason ?? 'save_failed')) play('denied')
}
