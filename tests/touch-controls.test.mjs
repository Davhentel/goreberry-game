import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'

const source = readFileSync(new URL('../src/engine/TouchControls.ts', import.meta.url), 'utf8')
const moduleUrl =
  'data:text/javascript,' + encodeURIComponent(stripTypeScriptTypes(source, { mode: 'transform' }))
const { TouchControls } = await import(moduleUrl)

test('A két érintőkar külön mozog, az irányítás elvesztése mindkettőt biztonságosan elengedi', () => {
  const captured = []
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 640,
    setPointerCapture: (id) => captured.push(id),
  })
  const window = new EventTarget()
  const document = Object.assign(new EventTarget(), { hidden: false })
  let twoSticks = true
  let pauses = 0
  globalThis.window = window
  globalThis.document = document
  const touch = (type, pointerId, clientX, clientY) =>
    canvas.dispatchEvent(
      Object.assign(new Event(type), { pointerId, clientX, clientY, pointerType: 'touch' }),
    )
  const controls = new TouchControls(
    canvas,
    () => twoSticks,
    () => {},
    () => pauses++,
  )
  try {
    touch('pointerdown', 1, 120, 170)
    touch('pointerdown', 2, 490, 170)
    touch('pointermove', 1, 169, 170)
    touch('pointermove', 2, 490, 105)
    assert.deepEqual(captured, [1, 2])
    assert.ok(Math.abs(controls.x - 1) < 1e-12)
    assert.equal(controls.y, 0)
    assert.equal(controls.right.dx, 0)
    assert.ok(Math.abs(controls.right.dy + 1) < 1e-12)

    touch('pointercancel', 2, 490, 105)
    assert.equal(controls.right.id, -1)
    assert.equal(controls.right.dy, 0)
    assert.ok(Math.abs(controls.x - 1) < 1e-12)
    touch('pointerdown', 3, 505, 140)
    window.dispatchEvent(new Event('blur'))
    assert.deepEqual([controls.left.id, controls.right.id, controls.x, controls.y], [-1, -1, 0, 0])
    assert.equal(pauses, 1)

    twoSticks = false
    touch('pointerdown', 4, 465, 120)
    assert.equal(controls.right.id, -1)
    touch('pointerdown', 5, 120, 170)
    assert.equal(controls.left.id, 5)
    document.hidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    assert.deepEqual([controls.left.id, controls.right.id], [-1, -1])
    assert.equal(pauses, 2)
  } finally {
    controls.destroy()
    delete globalThis.window
    delete globalThis.document
  }
})

test('Mentési és modális zárolás alatt a billentyűk, egér és mindkét érintőkar blokkolt', () => {
  const captured = new Set()
  const released = []
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 640,
    setPointerCapture: (id) => captured.add(id),
    hasPointerCapture: (id) => captured.has(id),
    releasePointerCapture: (id) => {
      captured.delete(id)
      released.push(id)
    },
  })
  const window = new EventTarget()
  let recovery = false
  let modal = false
  const document = Object.assign(new EventTarget(), {
    hidden: false,
    querySelector: () => (modal ? {} : null),
  })
  globalThis.window = window
  globalThis.document = document
  let dashes = 0,
    pauses = 0
  const controls = new TouchControls(
    canvas,
    () => true,
    () => dashes++,
    () => pauses++,
    () => recovery,
  )
  const pointer = (type, pointerId, clientX, clientY, pointerType = 'touch') =>
    canvas.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX, clientY, pointerType }))
  const press = (code) =>
    window.dispatchEvent(Object.assign(new Event('keydown'), { code, repeat: false }))
  try {
    pointer('pointerdown', 1, 120, 170)
    pointer('pointerdown', 2, 490, 170)
    pointer('pointermove', 1, 169, 170)
    pointer('pointermove', 2, 490, 105)
    controls.keys.add('KeyD')
    recovery = true
    // Previously active movement/directions are suppressed immediately.
    assert.deepEqual([controls.x, controls.y], [0, 0])
    for (const code of ['KeyD', 'ArrowUp', 'Space', 'Escape']) press(code)
    pointer('pointerdown', 3, 100, 150)
    pointer('pointermove', 4, 500, 100, 'mouse')
    assert.deepEqual(
      [controls.left.id, controls.right.id, controls.mouse, controls.keys.size],
      [-1, -1, false, 0],
    )
    assert.deepEqual(released, [1, 2])
    assert.deepEqual([dashes, pauses], [0, 0])

    recovery = false
    modal = true
    press('Space')
    press('Escape')
    pointer('pointerdown', 5, 490, 170)
    assert.deepEqual([controls.right.id, dashes, pauses], [-1, 0, 0])
    modal = false
    pointer('pointerdown', 6, 120, 170)
    pointer('pointermove', 6, 169, 170)
    assert.ok(Math.abs(controls.x - 1) < 1e-12)
  } finally {
    controls.destroy()
    delete globalThis.window
    delete globalThis.document
  }
})
