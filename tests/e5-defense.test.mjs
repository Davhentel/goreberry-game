import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DefenseAudio } from '../src/engine/DefenseAudio.ts'
import { Arena } from '../src/engine/Arena.ts'
import { encounter } from '../src/data/biomes20.ts'

const noop = () => {}
test('Apró életelszívások nem spamelnek; csak tényleges gyógyulás, küszöb és kolbász jelez', () => {
  const feedback = new DefenseAudio()
  assert.equal(feedback.heal(0, 100, 0), false)
  for (let i = 0; i < 3; i++) assert.equal(feedback.heal(1, 100, 0), false)
  assert.equal(feedback.heal(1, 100, 0), true)
  assert.equal(feedback.heal(40, 100, 0.1), false)
  assert.equal(feedback.heal(0, 100, 0.8), false)
  assert.equal(feedback.heal(1, 100, 0.8), true)
  assert.equal(feedback.heal(0, 100, 0.9, true), true) // speed pickup even at full HP
  assert.equal(feedback.heal(4, 100, 1.1), false)
})

test('Akadály-pattanások közös időkerete nem telik szünet alatt', () => {
  const feedback = new DefenseAudio()
  assert.equal(feedback.bounce(0), true)
  for (let i = 0; i < 500; i++) assert.equal(feedback.bounce(0), false)
  assert.equal(feedback.bounce(0.119), false)
  assert.equal(feedback.bounce(0.12), true)
})

test('Savtartály, láda és kapcsoló pontosan a tényleges eseménykor ad hangot', () => {
  const cues = []
  const arena = new Arena(noop, cue => cues.push(cue))
  const room = encounter(1)
  arena.reset(room, 960, 540)
  const acid = arena.props.find(o => o.kind === 'acid')
  arena.break(acid, noop)
  arena.break(acid, noop)
  assert.deepEqual(cues, ['acidBreak'])
  const crate = arena.props.find(o => o.kind === 'crate')
  arena.break(crate, noop)
  assert.deepEqual(cues, ['acidBreak'])
  arena.break(crate, noop)
  arena.break(crate, noop)
  assert.deepEqual(cues, ['acidBreak', 'crateBreak'])
  const plate = arena.props.find(o => o.kind === 'switch')
  arena.advance(1 / 60, room, plate, false, noop, noop)
  for (let i = 0; i < 60; i++) arena.advance(1 / 60, room, plate, false, noop, noop)
  assert.deepEqual(cues, ['acidBreak', 'crateBreak', 'grinderSwitch'])
})
