// A mutation describes intent applied to an isolated draft; only economy()
// may add the durable saved flag after the save transaction completes.
export type MutationResult = {
  applied: boolean
  reason?: string
  charged?: Record<string, number>
  credited?: Record<string, number>
  itemId?: number
  added?: number
  rejected?: number
}
export type EconomyResult = MutationResult & { saved: boolean }
export const applied = (extra: Omit<MutationResult, 'applied'> = {}): MutationResult => ({
  applied: true,
  ...extra,
})
export const rejected = (
  reason: string,
  extra: Omit<MutationResult, 'applied' | 'reason'> = {},
): MutationResult => ({ applied: false, reason, ...extra })
const reasons: Record<string, string> = {
  stale_price:
    'Az ár vagy a tárgy állapota időközben megváltozott. Ellenőrizd az új értéket, és erősítsd meg újra.',
  stale_item: 'A felszerelés időközben megváltozott. Ellenőrizd az aktuális tárgyat.',
  already_applied: 'A műveletet már elvégezték.',
  already_equipped: 'A tárgy már fel van szerelve.',
  already_unequipped: 'A tárgy már le van véve.',
  already_claimed: 'A mérföldkövet már átvetted.',
  not_unlocked: 'A mérföldkő még nem teljesült.',
  not_owned: 'A tárgy már nincs a táskában.',
  invalid_item: 'A kiválasztott tárgy nem érhető el.',
  invalid_selection: 'A kijelölt tárgyak nem használhatók fel. A felszerelt utolsó példány védett.',
  invalid: 'A művelet nem hajtható végre.',
  insufficient_funds: 'Nincs elegendő valuta.',
  max_level: 'Elérted a legmagasabb szintet.',
  no_change: 'Nem történt változás.',
  wallet_cap: 'A tárcák elérték az 1 milliárdos plafont — a tárgy megmaradt.',
  currency_cap: 'A célvaluta elérte a plafont',
  inventory_full: 'Tárgykészlet megtelt.',
  stale_profile: 'A mentési profil időközben megváltozott. A régi műveletet nem hajtottuk végre.',
  save_failed: 'A mentés nem sikerült, a művelet visszaigazolása nem történt meg.',
}
export function economyNotice(result: EconomyResult): string {
  if (!result.saved) return reasons[result.reason ?? 'save_failed'] ?? reasons.save_failed
  if (!result.applied) return reasons[result.reason ?? 'no_change'] ?? reasons.invalid
  return ''
}
