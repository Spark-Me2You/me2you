import { describe, expect, it } from 'vitest'
import { BOUNTY_PRICE_LADDER, BOUNTY_PRIZE_GOAL, formatBucks, MOST_WANTED_PRICE } from './bountyConfig'

describe('bounty price ladder', () => {
  it('rises every step and splits evenly in two', () => {
    for (let i = 1; i < BOUNTY_PRICE_LADDER.length; i++) {
      expect(BOUNTY_PRICE_LADDER[i]).toBeGreaterThan(BOUNTY_PRICE_LADDER[i - 1])
    }
    for (const price of BOUNTY_PRICE_LADDER) expect(price % 2).toBe(0)
  })

  it('tops out at the most wanted price', () => {
    expect(MOST_WANTED_PRICE).toBe(2500)
  })
})

describe('prize goal', () => {
  // One most-wanted catch pays each side half the top price, so a lower goal
  // could be won from a single lucky spin.
  it('takes more than one most-wanted catch to reach', () => {
    expect(BOUNTY_PRIZE_GOAL).toBeGreaterThan(MOST_WANTED_PRICE / 2)
  })
})

describe('formatBucks', () => {
  it('adds a dollar sign and thousands separators', () => {
    expect(formatBucks(50)).toBe('$50')
    expect(formatBucks(2500)).toBe('$2,500')
  })
})
