type ProtectionState = {
  dying: boolean
  god: boolean
  dashing: boolean
  invulnerable: boolean
  projectile: boolean
}
type Defenses = {
  evade: () => boolean
  protected: () => boolean
  guard: () => boolean
  bone: () => boolean
  skill: () => boolean
}

export function resolveProtection(state: ProtectionState, defense: Defenses) {
  if (state.dying || state.god) return 'ignored'
  if (state.dashing) return 'dash'
  if (state.invulnerable) return 'ignored'
  if (defense.evade()) return 'evade'
  if (defense.protected()) return 'ignored'
  if (defense.guard()) return 'guard'
  // Preserve general-purpose charges by using the projectile-only shield first.
  if (state.projectile && defense.bone()) return 'bone'
  if (defense.skill()) return 'skill'
  return 'damage'
}

export function resolveSelfDetonation(foe: { hp: number; shield: number; hitByPlayer: boolean }) {
  if (foe.hp <= 0) return undefined
  const result = { lostHP: foe.hp, credited: foe.hitByPlayer }
  foe.hp = 0
  foe.shield = 0
  return result
}
