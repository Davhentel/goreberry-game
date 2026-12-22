import test from 'node:test'
import assert from 'node:assert/strict'
import { GameLoop } from '../src/engine/GameLoop.ts'
import { RenderInterpolation } from '../src/engine/RenderInterpolation.ts'
import { backingSize, backingRatio } from '../src/engine/RenderResolution.ts'
import { ObjectPool } from '../src/engine/ObjectPool.ts'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
const source = readFileSync(new URL('../src/engine/TouchControls.ts', import.meta.url), 'utf8')
const { TouchControls } = await import('data:text/javascript,' + encodeURIComponent(stripTypeScriptTypes(source, { mode: 'transform' })))

function clock(t) {
  let now = 0
  let id = 0
  const queue = new Map()
  t.mock.method(performance, 'now', () => now)
  const oldRequest = globalThis.requestAnimationFrame
  const oldCancel = globalThis.cancelAnimationFrame
  globalThis.requestAnimationFrame = (fn) => { queue.set(++id, fn); return id }
  globalThis.cancelAnimationFrame = (frame) => queue.delete(frame)
  t.after(() => {
    if (oldRequest === undefined) delete globalThis.requestAnimationFrame
    else globalThis.requestAnimationFrame = oldRequest
    if (oldCancel === undefined) delete globalThis.cancelAnimationFrame
    else globalThis.cancelAnimationFrame = oldCancel
  })
  return {
    get pending() { return queue.size },
    frame(ms = 4) {
      now += ms
      const callbacks = [...queue.values()]
      queue.clear()
      for (const fn of callbacks) fn(now)
    },
  }
}

for (const [rate, expected] of [[60, 60], [120, 120], [0, 250]]) {
  test(`250 Hz-es RAF: ${rate || 'korlátlan'} módban 60 egyforma fizikai lépés és ${expected} valódi rajzolás`, (t) => {
    const time = clock(t)
    let steps = 0
    const alpha = []
    const loop = new GameLoop((dt) => { assert.equal(dt, 1 / 60); steps++ }, (a) => alpha.push(a), () => 1, () => rate)
    loop.start()
    for (let i = 0; i < 250; i++) time.frame()
    assert.equal(steps, 60)
    assert.equal(alpha.length, expected)
    if (rate === 120) {
      assert.ok(alpha.some(a => a > 0 && a < 1))
      assert.ok(alpha.every(a => a >= 0 && a <= 1))
    } else assert.ok(alpha.every(a => a === 1))
    assert.ok(Math.abs(loop.fps - expected) <= 2)
    loop.stop()
  })
}

test('Mindhárom képfrissítés megőrzi a hitstop, a szünet és a coalesced egyszeri redraw viselkedést', (t) => {
  const time = clock(t)
  for (const rate of [60, 120, 0]) {
    let speed = 1, steps = 0, draws = 0
    const loop = new GameLoop(() => steps++, () => draws++, () => speed, () => rate)
    loop.start()
    for (let i = 0; i < 25; i++) time.frame()
    assert.equal(steps, 6)
    loop.hitStop(40)
    for (let i = 0; i < 10; i++) time.frame()
    assert.equal(steps, 6, 'hitstop alatt ne induljon szimuláció')
    for (let i = 0; i < 25; i++) time.frame()
    assert.equal(steps, 12)
    speed = 0
    time.frame()
    const paused = draws
    for (let i = 0; i < 250; i++) time.frame()
    assert.equal(draws, paused)
    assert.equal(time.pending, 0)
    loop.invalidate()
    loop.invalidate()
    time.frame()
    assert.equal(draws, paused + 1)
    assert.equal(steps, 12)
    speed = 1
    loop.wake()
    time.frame()
    assert.equal(draws, paused + 2, 'folytatáskor egy új képkocka')
    assert.equal(steps, 12)
    loop.stop()
  }
})

test('Valós interpoláció: félúton látszik, visszaáll a pontos fizikai állapot, újrafelhasznált pool-elem nem örököl régi koordinátát', () => {
  const visual = new RenderInterpolation()
  const pool = new ObjectPool(2, () => ({ x: 0, y: 0, z: 0 }))
  const player = { x: 12, y: 24 }
  const old = pool.take()
  const survivor = pool.take()
  assert.equal(pool.take(), undefined)
  visual.begin()
  visual.capture(player)
  for (let i = 0; i < pool.count; i++) visual.capture(pool.entries[i], pool.generationAt(i))
  player.x = 24
  player.y = 36
  survivor.x = 20
  survivor.y = 40
  survivor.z = 8
  pool.release(0)
  const newShot = pool.take()
  assert.equal(newShot, old)
  newShot.x = 50
  newShot.y = 80
  newShot.z = 7
  visual.apply(player, 0.5)
  for (let i = 0; i < pool.count; i++) visual.apply(pool.entries[i], 0.5, pool.generationAt(i))
  assert.deepEqual(player, { x: 18, y: 30 })
  assert.deepEqual(survivor, { x: 10, y: 20, z: 4 })
  assert.deepEqual(newShot, { x: 50, y: 80, z: 7 })
  visual.restore()
  assert.deepEqual(player, { x: 24, y: 36 })
  assert.deepEqual(survivor, { x: 20, y: 40, z: 8 })
  assert.deepEqual(newShot, { x: 50, y: 80, z: 7 })
  assert.equal(pool.count, 2)
})

test('0,6× / 0,8× / natív skála: azonos CSS hitbox, pontos kétirányú transzformáció és két érintőkar', () => {
  const cssWidth = 667, cssHeight = 375
  const worldScale = cssHeight / 540
  const point = { x: 290, y: 240 }, radius = 30
  const cssHit = { x: point.x * worldScale, y: point.y * worldScale, r: radius * worldScale }
  globalThis.window = new EventTarget()
  globalThis.document = Object.assign(new EventTarget(), { hidden: false })
  try {
    let expectedInput
    for (const scale of [1, 0.8, 0.6]) {
      const size = backingSize(cssWidth, cssHeight, 2, scale)
      assert.equal(size.width, Math.round(cssWidth * 2 * scale))
      assert.equal(size.height, Math.round(cssHeight * 2 * scale))
      const transform = backingRatio(size.width, size.height, cssWidth, cssHeight)
      // CSS converts the scaled backing canvas back to its original rectangle,
      // including its hit circle even when backing dimensions were rounded.
      assert.ok(Math.abs(point.x * worldScale * transform.x * cssWidth / size.width - cssHit.x) < 1e-10)
      assert.ok(Math.abs(point.y * worldScale * transform.y * cssHeight / size.height - cssHit.y) < 1e-10)
      assert.ok(Math.abs(radius * worldScale * transform.x * cssWidth / size.width - cssHit.r) < 1e-10)
      const canvas = Object.assign(new EventTarget(), {
        clientWidth: cssWidth, clientHeight: cssHeight, ...size, setPointerCapture() {},
      })
      const controls = new TouchControls(canvas, () => true, () => {}, () => {})
      const touch = (type, pointerId, clientX, clientY) =>
        canvas.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX, clientY, pointerType: 'touch' }))
      touch('pointerdown', 1, 140, 180)
      touch('pointerdown', 2, 490, 180)
      touch('pointermove', 1, 168, 155)
      touch('pointermove', 2, 510, 210)
      const got = [controls.x, controls.y, controls.right.dx, controls.right.dy]
      if (!expectedInput) expectedInput = got
      else assert.deepEqual(got, expectedInput)
      assert.ok(got.every(n => n !== 0))
      controls.destroy()
    }
  } finally {
    delete globalThis.window
    delete globalThis.document
  }
})
