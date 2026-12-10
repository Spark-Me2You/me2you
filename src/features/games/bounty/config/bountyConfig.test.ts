import { describe, expect, it } from 'vitest'
import { BOUNTY_PRICE_LADDER, formatBucks, MOST_WANTED_PRICE } from './bountyConfig'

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

describe('formatBucks', () => {
  it('adds a dollar sign and thousands separators', () => {
    expect(formatBucks(50)).toBe('$50')
    expect(formatBucks(2500)).toBe('$2,500')
  })
})
