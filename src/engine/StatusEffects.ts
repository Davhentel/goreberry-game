// Status durations are simulation seconds; slow intensity is a percentage.
// Refreshes preserve the strongest active effect and the longest remaining duration.
export function applySlow(target: { slow: number; slowFactor: number }, percent: number, seconds: number) {
  if (percent <= 0 || seconds <= 0) return
  target.slowFactor = Math.max(target.slow > 0 ? target.slowFactor : 0, percent)
  target.slow = Math.max(target.slow, seconds)
}

export function applyStun(target: { stun: number }, seconds: number) {
  if (seconds > 0) target.stun = Math.max(target.stun, seconds)
}
