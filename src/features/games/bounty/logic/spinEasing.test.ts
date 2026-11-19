import { describe, expect, it } from 'vitest'
import { easeOutQuint, reelPosition } from './spinEasing'

describe('easeOutQuint', () => {
  it('runs from 0 to 1 and clamps outside that range', () => {
    expect(easeOutQuint(0)).toBe(0)
    expect(easeOutQuint(1)).toBe(1)
    expect(easeOutQuint(-1)).toBe(0)
    expect(easeOutQuint(2)).toBe(1)
  })

  it('is monotonic and front-loaded (fast start, slow finish)', () => {
    let prev = 0
    for (let t = 0.05; t <= 1; t += 0.05) {
      const v = easeOutQuint(t)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
    expect(easeOutQuint(0.25)).toBeGreaterThan(0.7)
  })
})

describe('reelPosition', () => {
  it('lands exactly on the last index and stays there', () => {
    expect(reelPosition(0, 4000, 35)).toBe(0)
    expect(reelPosition(4000, 4000, 35)).toBe(35)
    expect(reelPosition(9000, 4000, 35)).toBe(35)
  })

  it('jumps straight to the end with no duration', () => {
    expect(reelPosition(0, 0, 10)).toBe(10)
  })
})
