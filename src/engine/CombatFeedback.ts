import type { ShotVoice } from './AudioSynth'

// Catalog names determine timbre only; this does not change hit detection or weapon stats.
export function shotVoice(name: string): ShotVoice {
  const lower = name.toLocaleLowerCase('hu')
  if (/villám|elektro|tesla|sokk/.test(lower)) return 'electric'
  if (/fagy|jég|hulla.?ház/.test(lower)) return 'ice'
  if (/mérg|méreg|sav|hány|pestis/.test(lower)) return 'acid'
  if (/tűz|láng|napalm|krematórium|gyufa/.test(lower)) return 'fire'
  if (/pisztoly|ágyú|golyó|fegyver|vető|puska|sörét|stukk|löveg/.test(lower)) return 'gun'
  if (/csúzli|nyíl|(?:^|[ -])íj|lándzsa/.test(lower)) return 'bow'
  if (/vágó|bárd|penge|kés|balta|olló|fűrész|kard|kasza|guillotin/.test(lower)) return 'blade'
  if (/ütő|kalapács|ököl|lapát|bot|tégla|dorong|zúzó/.test(lower)) return 'blunt'
  return 'magic'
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
