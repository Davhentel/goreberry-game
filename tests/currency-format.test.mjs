import test from 'node:test'
import assert from 'node:assert/strict'
import { compactBalance, exactBalance } from '../src/data/currencyFormat.ts'

test('A magyar pénzkijelzés határértékei rövidek, és nem kerekítenek magasabb egységre', () => {
  for (const [amount, expected] of [
    [0, '0'],
    [1_000, '1000'],
    [99_999, '99\u00a0999'],
    [100_000, '100\u00a0ezer'],
    [999_999, '999\u00a0ezer'],
    [1_000_000, '1\u00a0M'],
    [1_123_456, '1,1\u00a0M'],
    [999_999_999, '999,9\u00a0M'],
    [1_000_000_000, '1\u00a0Mrd'],
  ])
    assert.equal(compactBalance(amount), expected, String(amount))
  assert.equal(exactBalance(0), '0')
  assert.equal(exactBalance(1_000_000_000), '1\u00a0000\u00a0000\u00a0000')
})
