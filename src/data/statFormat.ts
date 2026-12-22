// These formatters affect display only; the engine retains full numeric precision.
const statNumber = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 1 })
const statRate = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 2 })

export const formatStatNumber = (value: number) => statNumber.format(value)
export const formatStatPercent = (value: number) => formatStatNumber(value) + '%'
export const formatStatRate = (value: number) => statRate.format(value) + '×'
