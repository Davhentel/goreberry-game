import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchesSearch, searchKey } from '../src/data/search.ts'

test('A magyar tárgy-, képesség- és evolúciókeresés ékezettől és kisbetűtől független', () => {
  for (const [value, query] of [
    ['Horgászbot Horoggal','horgaszbot'],
    ['Tűz-Krematórium','TUZ'],
    ['Első Esély','elso'],
    ['Kínzó-Kovács','  ki\u0301nzo\u0301  '],
    ['Hóhér Tűsarkú','HOHER TUSARKU'],
    ['VÉRNÓVA','vernova'],
  ]) assert.ok(matchesSearch(value, query), value)
  assert.equal(searchKey('ŐŰÁÉÓÖÚÜÍ'), 'ouaeoouui')
  assert.equal(matchesSearch('Horgászbot Horoggal','krumpli'), false)
  assert.equal(matchesSearch('Horgászbot Horoggal',''), true)
})
