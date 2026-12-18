import test from 'node:test'
import assert from 'node:assert/strict'
import { hitStopMilliseconds, lowHealthStrength, shotVoice } from '../src/engine/CombatFeedback.ts'
import { RunStats } from '../src/engine/RunStats.ts'

test('A sebzést csak valós találat adja hozzá, a jelentés megtartja a forrást és a kategóriát', () => {
  const run = new RunStats()
  run.hit(85, 'Rozsdás Hentesbárd', 0.001, 'weapon')
  run.hit(15, 'Kivégző-Guillotine', 0.001, 'skill')
  run.hit(50, 'TESLA-GOLYÓSZÓRÓ', 0.001, 'evolution')
  run.hit(0, 'Nincs találat')
  run.hit(NaN, 'Nincs találat')
  run.kill()
  run.kill(true)
  run.reward(30, 2, 1)
  run.reward(15, 1, 2)
  assert.equal(run.total, 150)
  assert.equal(run.sources.size, 3)
  assert.equal(run.categories.get('TESLA-GOLYÓSZÓRÓ'), 'evolution')
  assert.ok(Math.abs(run.blood - 0.15) < 0.00001)
  assert.deepEqual(
    [run.kills, run.bosses, run.best, run.rewardGold, run.gems, run.shards],
    [2, 1, 2, 45, 3, 3],
  )
})

test('A kritikus és végzetes becsapódás 30–60 ms, a veszélyjelzés 25 százalék alatt él', () => {
  assert.equal(hitStopMilliseconds(false, false, false, false), 0)
  assert.equal(hitStopMilliseconds(false, true, false, false), 30)
  assert.equal(hitStopMilliseconds(true, false, false, false), 45)
  assert.equal(hitStopMilliseconds(false, true, true, false), 60)
  assert.equal(hitStopMilliseconds(false, true, false, true), 60)
  assert.equal(lowHealthStrength(25, 100), 0)
  assert.equal(lowHealthStrength(0, 100), 0)
  assert.ok(lowHealthStrength(5, 100) > lowHealthStrength(24, 100))
})

test('Külön fegyverhang jut a közelharci, távolsági és elemi családoknak', () => {
  assert.deepEqual(
    [
      'Rozsdás Hentesbárd',
      'Szöges Baseballütő',
      'Fakéreg Íj',
      'Vérbogyó Gránátvető',
      'Gyufa-Pálca',
      'Jégszilánk',
      'Láncvillám',
      'Savköpő',
      'Sötét Üstökös',
    ].map(shotVoice),
    ['blade', 'blunt', 'bow', 'gun', 'fire', 'ice', 'electric', 'acid', 'magic'],
  )
})
