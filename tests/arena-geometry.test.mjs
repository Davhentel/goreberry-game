import assert from 'node:assert/strict'
import { test } from 'node:test'
import { biomes, encounter } from '../src/data/biomes20.ts'

test('A végtelen mód tíz hullámig ugyanazt a tényleges arénaelrendezést tartja', () => {
  for (let world = 0; world < 20; world++) {
    const base = world * 10 + 1
    const first = encounter(base, 'endless')
    assert.equal(first.layout, Number(biomes[world].layouts[0]))
    for (let offset = 0; offset < 10; offset++) {
      const room = encounter(base + offset, 'endless')
      assert.equal(room.world, world)
      assert.equal(room.layout, first.layout)
      assert.equal(room.room, offset + 1)
      assert.equal(encounter(base + offset).layout, Number(biomes[world].layouts[offset]))
    }
  }
})
