const whole = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 0 })
const short = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 1, useGrouping: false })
export const compactBalanceAt = 100_000
export const exactBalance = (amount: number) => whole.format(amount)

export function compactBalance(amount: number) {
  if (amount < compactBalanceAt) return exactBalance(amount)
  if (amount < 1_000_000) return short.format(Math.floor(amount / 1_000)) + '\u00a0ezer'
  if (amount < 1_000_000_000) return short.format(Math.floor(amount / 100_000) / 10) + '\u00a0M'
  return short.format(Math.floor(amount / 100_000_000) / 10) + '\u00a0Mrd'
}
