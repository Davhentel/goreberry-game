import type { DamageKind } from './Phase5Combat.ts'

// One periodic hit can contain several damage types. The room applies their
// individual gear modifiers before its single rounding/shield/health step.
export type DamagePart = { source: string; kind: DamageKind; amount: number }

export function weightDamageParts(
  parts: readonly DamagePart[],
  multiplier: (part: DamagePart) => number,
): DamagePart[] {
  return parts.map((part) => ({ ...part, amount: part.amount * multiplier(part) }))
}

export function totalDamageParts(parts: readonly DamagePart[]) {
  return parts.reduce((sum, part) => sum + part.amount, 0)
}

// Keep the original aggregate strike rounding before gear and general
// amplification. Rounding each part independently would alter low-attack
// builds. The weighted average retains each part's own modifier.
export function resolvedPartsAmount(
  parts: readonly DamagePart[],
  weighted: readonly DamagePart[],
) {
  const raw = totalDamageParts(parts)
  return raw > 0 ? Math.max(1, Math.round(raw)) * (totalDamageParts(weighted) / raw) : 0
}

// Only damage that actually reached HP is reported. The rounded cumulative
// shares sum to exactly the single resolved hit, including shield absorption,
// boss phase floors and overkill. All kill/heal/proc effects remain in Room.hit.
export function distributeDamage(
  parts: readonly DamagePart[],
  dealt: number,
  record: (source: string, amount: number) => void,
) {
  const total = totalDamageParts(parts)
  if (dealt <= 0 || total <= 0) return
  let weight = 0
  let accounted = 0
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    weight += part.amount
    const cumulative =
      i === parts.length - 1 ? dealt : Math.round((dealt * weight) / total)
    if (cumulative > accounted) record(part.source, cumulative - accounted)
    accounted = cumulative
  }
}
