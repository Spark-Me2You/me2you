import { describe, expect, it } from 'vitest'
import type { HubUserData } from '@/features/hub/services/hubService'
import { QUESTION_BANK } from '../config/questionBank'
import { buildReel, pickQuestion, pickRandom, pickTarget, toCandidates, type BountyCandidate } from './pickTarget'

const user = (id: string, photo: string | null): HubUserData => ({
  user: { id, name: `name-${id}`, status: null, pronouns: null, major: null, interests: null, created_at: '', accessory: null },
  profileImageUrl: photo,
})

const cand = (id: string): BountyCandidate => ({ id, name: id, photoUrl: `${id}.jpg`, accessory: null, price: 50 })

/** Deterministic random sequence. */
const seq = (...values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]
}

describe('toCandidates', () => {
  const board = new Map([['a', 50], ['b', 100], ['c', 2500]])

  it('keeps only people with a photo, and attaches their price', () => {
    const result = toCandidates([user('a', 'a.jpg'), user('b', null), user('c', 'c.jpg')], board)
    expect(result.map((c) => c.id)).toEqual(['a', 'c'])
    expect(result[0]).toEqual({ id: 'a', name: 'name-a', photoUrl: 'a.jpg', accessory: null, price: 50 })
    expect(result[1].price).toBe(2500)
  })

  it('leaves out people who are not on the board (not opted in)', () => {
    const result = toCandidates([user('a', 'a.jpg'), user('d', 'd.jpg')], board)
    expect(result.map((c) => c.id)).toEqual(['a'])
  })
})

describe('pickRandom', () => {
  it('maps random() onto the list, clamping 1 to the last item', () => {
    expect(pickRandom(['x', 'y', 'z'], () => 0)).toBe('x')
    expect(pickRandom(['x', 'y', 'z'], () => 0.5)).toBe('y')
    expect(pickRandom(['x', 'y', 'z'], () => 1)).toBe('z')
  })

  it('throws on an empty list', () => {
    expect(() => pickRandom([])).toThrow()
  })
})

describe('pickTarget', () => {
  const pool = [cand('a'), cand('b'), cand('c')]

  it('never repeats the previous target when there is a choice', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      expect(pickTarget(pool, 'a', () => r).id).not.toBe('a')
    }
  })

  it('allows a repeat when only one person is in the pool', () => {
    expect(pickTarget([cand('a')], 'a').id).toBe('a')
  })
})

describe('pickQuestion', () => {
  it('avoids the previous question', () => {
    const first = QUESTION_BANK[0]
    expect(pickQuestion(QUESTION_BANK, first.id, () => 0).id).not.toBe(first.id)
  })

  it('has unique, non-empty questions in the bank', () => {
    expect(new Set(QUESTION_BANK.map((q) => q.id)).size).toBe(QUESTION_BANK.length)
    for (const q of QUESTION_BANK) {
      expect(q.text.trim()).not.toBe('')
      expect(q.text).toBe(q.text.toLowerCase())
      expect(q.text.length).toBeLessThanOrEqual(300)
    }
  })
})

describe('buildReel', () => {
  const pool = [cand('a'), cand('b'), cand('c'), cand('d')]

  it('has the requested length and ends on the target', () => {
    const reel = buildReel(pool, pool[2], 20, seq(0.1, 0.7, 0.4))
    expect(reel).toHaveLength(20)
    expect(reel[19].id).toBe('c')
  })

  it('does not show the target twice in a row at the end', () => {
    for (let len = 2; len < 12; len++) {
      for (const r of [0, 0.25, 0.5, 0.75, 0.99]) {
        const reel = buildReel(pool, pool[0], len, () => r)
        expect(reel[len - 2].id).not.toBe('a')
      }
    }
  })

  it('handles tiny inputs', () => {
    expect(buildReel(pool, pool[0], 0)).toEqual([])
    expect(buildReel(pool, pool[0], 1).map((c) => c.id)).toEqual(['a'])
  })
})
