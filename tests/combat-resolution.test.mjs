import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveProtection, resolveSelfDetonation } from '../src/engine/CombatResolution.ts'

function evaluate(state = {}, defending = []) {
  const calls = []
  const actions = Object.fromEntries(
    ['evade', 'protected', 'guard', 'bone', 'skill'].map((name) => [
      name,
      () => {
        calls.push(name)
        return defending.includes(name)
      },
    ]),
  )
  const result = resolveProtection(
    { dying: false, god: false, dashing: false, invulnerable: false, projectile: true, ...state },
    actions,
  )
  return { result, calls }
}

test('A suhanás, sérthetetlenség és halhatatlanság nem költ pajzsot', () => {
  for (const effect of ['dying', 'god', 'invulnerable'])
    assert.deepEqual(evaluate({ [effect]: true }, ['bone', 'skill']), { result: 'ignored', calls: [] })
  assert.deepEqual(evaluate({ dashing: true, invulnerable: true }, ['bone']), {
    result: 'dash',
    calls: [],
  })
  assert.deepEqual(evaluate({}, ['evade', 'bone']), { result: 'evade', calls: ['evade'] })
  assert.deepEqual(evaluate({}, ['protected', 'bone']), {
    result: 'ignored',
    calls: ['evade', 'protected'],
  })
  assert.deepEqual(evaluate({}, ['guard', 'bone']), {
    result: 'guard',
    calls: ['evade', 'protected', 'guard'],
  })
})

test('A csontpajzs csak lövedéket blokkol, és nem költi el a képességpajzsot', () => {
  assert.deepEqual(evaluate({}, ['bone', 'skill']), {
    result: 'bone',
    calls: ['evade', 'protected', 'guard', 'bone'],
  })
  assert.deepEqual(evaluate({ projectile: false }, ['bone', 'skill']), {
    result: 'skill',
    calls: ['evade', 'protected', 'guard', 'skill'],
  })
  assert.deepEqual(evaluate({ projectile: false }, ['bone']), {
    result: 'damage',
    calls: ['evade', 'protected', 'guard', 'skill'],
  })
})

test('Az önrobbanás egyszer zárja le a célpontot; a kredithez igazolt korábbi találat kell', () => {
  const untouched = { hp: 100, shield: 30, hitByPlayer: false }
  assert.deepEqual(resolveSelfDetonation(untouched), { lostHP: 100, credited: false })
  assert.equal(untouched.hp, 0)
  assert.equal(untouched.shield, 0)
  assert.equal(resolveSelfDetonation(untouched), undefined)
  const wounded = { hp: 42, shield: 0, hitByPlayer: true }
  assert.deepEqual(resolveSelfDetonation(wounded), { lostHP: 42, credited: true })
  assert.equal(resolveSelfDetonation(wounded), undefined)
})
