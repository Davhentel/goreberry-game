import test from 'node:test'
import assert from 'node:assert/strict'
import { GameLoop } from '../src/engine/GameLoop.ts'

function clock(t) {
  let now = 0
  let id = 0
  const scheduled = new Map()
  t.mock.method(performance, 'now', () => now)
  const oldRequest = globalThis.requestAnimationFrame
  const oldCancel = globalThis.cancelAnimationFrame
  globalThis.requestAnimationFrame = (fn) => {
    scheduled.set(++id, fn)
    return id
  }
  globalThis.cancelAnimationFrame = (frame) => scheduled.delete(frame)
  t.after(() => {
    if (oldRequest === undefined) delete globalThis.requestAnimationFrame
    else globalThis.requestAnimationFrame = oldRequest
    if (oldCancel === undefined) delete globalThis.cancelAnimationFrame
    else globalThis.cancelAnimationFrame = oldCancel
  })
  return {
    get pending() { return scheduled.size },
    frame(ms = 17) {
      now += ms
      const callbacks = [...scheduled.values()]
      scheduled.clear()
      callbacks.forEach((fn) => fn(now))
    },
  }
}

test('Szünet alatt nulla rajzolás; resize és beállítások egyetlen álló képkockát frissítenek', (t) => {
  const time = clock(t)
  let speed = 1
  let updates = 0
  let draws = 0
  const loop = new GameLoop(() => updates++, () => draws++, () => speed)
  loop.start()
  time.frame()
  assert.equal(draws, 1)
  assert.equal(updates, 1)
  speed = 0
  time.frame() // The already scheduled callback observes the pause and stops.
  for (let i = 0; i < 108; i++) time.frame()
  assert.equal(draws, 1)
  assert.equal(updates, 1)
  assert.equal(time.pending, 0)
  loop.invalidate() // resize
  loop.invalidate() // coalesced visual settings change
  assert.equal(time.pending, 1)
  time.frame()
  assert.equal(draws, 2)
  assert.equal(updates, 1)
  assert.equal(time.pending, 0)
  loop.invalidate() // later brutality change
  time.frame()
  assert.equal(draws, 3)
  assert.equal(updates, 1)
  assert.equal(time.pending, 0)
  time.frame(60_000) // No catching up an entire minute on resume.
  speed = 1
  loop.wake()
  time.frame()
  assert.equal(draws, 4)
  assert.equal(updates, 2)
  assert.equal(time.pending, 1)
  loop.stop()
  loop.invalidate()
  assert.equal(time.pending, 0)
})

test('A képességválasztó előtt kirajzolódik az utolsó harci állapot; nincs újabb ütemezés', (t) => {
  const time = clock(t)
  let speed = 10
  let updates = 0
  let draws = 0
  const loop = new GameLoop(() => { updates++; speed = 0 }, () => draws++, () => speed)
  loop.start()
  time.frame()
  assert.equal(updates, 1)
  assert.equal(draws, 1)
  assert.equal(time.pending, 0)
  time.frame(1800)
  assert.equal(draws, 1)
})

test('A futamnyitó képességválasztóhoz elkészül az első canvas-kép, majd a motor vár', (t) => {
  const time = clock(t)
  let speed = 0
  let updates = 0
  let draws = 0
  const loop = new GameLoop(() => updates++, () => draws++, () => speed)
  loop.start()
  time.frame()
  assert.equal(updates, 0)
  assert.equal(draws, 1)
  assert.equal(time.pending, 0)
  speed = 1
  loop.wake()
  time.frame()
  assert.equal(updates, 1)
  assert.equal(draws, 2)
  assert.equal(time.pending, 1)
  loop.stop()
})
