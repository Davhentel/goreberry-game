import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RunStats } from '../src/engine/RunStats.ts'

test('A fő- és minifőellenfeleket külön számolja, mindkettő része az összesítésnek', () => {
  const run = new RunStats()
  run.kill('normal')
  run.kill('mini')
  run.kill('mini')
  assert.deepEqual([run.kills, run.minis, run.bosses, run.best], [3, 2, 0, 3])
  run.kill('boss')
  assert.deepEqual([run.kills, run.minis, run.bosses, run.best], [4, 2, 1, 4])
})

test('A kifolyt vér eseményenként skálázódik, a sebzés és a DPS nem', () => {
  const run = new RunStats()
  run.hit(100, 'Támadás', 0)
  assert.equal(run.blood, 0.025)
  run.hit(100, 'Támadás', 1)
  assert.equal(run.blood, 0.125)
  run.hit(100, 'Támadás', 2)
  assert.ok(Math.abs(run.blood - 0.345) < 1e-10)
  run.recordBlood(100, 2)
  run.recordBlood(NaN, 1)
  run.recordBlood(-10, 1)
  assert.ok(Math.abs(run.blood - 0.565) < 1e-10)
  assert.deepEqual([run.total, run.maxDps, run.sources.get('Támadás')], [300, 300, 300])
})
