import test from 'node:test'
import assert from 'node:assert/strict'
import { SkillSystem } from '../src/engine/SkillSystem.ts'
import { RunStats } from '../src/engine/RunStats.ts'

test('Az új profil külön képesség- és futamstatisztikát kap, a régi példány saját bélyeggel marad', () => {
  const previousSkills = new SkillSystem(() => 0, 'régi-profil')
  const previousStats = new RunStats('régi-profil')
  previousSkills.grant(6)
  previousStats.hit(500, 'Régi támadás')
  previousStats.reward(100, 10, 5)
  const nextSkills = new SkillSystem(() => 0, 'új-profil')
  const nextStats = new RunStats('új-profil')
  assert.equal(previousSkills.profileId, previousStats.profileId)
  assert.equal(nextSkills.profileId, nextStats.profileId)
  assert.notEqual(previousStats.profileId, nextStats.profileId)
  assert.equal(previousSkills.total, 1)
  assert.equal(previousStats.total, 500)
  assert.equal(nextSkills.total, 0)
  assert.equal(nextStats.total, 0)
  assert.equal(nextStats.rewardGold, 0)
  assert.equal(nextStats.gems, 0)
  assert.equal(nextStats.shards, 0)
})
