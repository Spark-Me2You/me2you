import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_ACCESSORY_SETTINGS, type ProfileWithImage } from '../types/profileTypes'
import type { WornGarment } from '@/features/clothesline/types'
import { profileCache } from './profileCache'

const GARMENT = {
  id: 'g1',
  kind: 'bottom',
  url: 'https://example.test/g1.png',
  fit: { relativeX: 4, relativeY: -2, scale: 1.2 },
} as WornGarment

const PROFILE = { profile: { id: 'u1' }, imageUrl: 'https://x/photo?token=1' } as unknown as ProfileWithImage

describe('profileCache', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    profileCache.clear()
  })
  afterEach(() => vi.useRealTimers())

  it('returns what was stored for the same user', () => {
    profileCache.setProfile('u1', PROFILE)
    profileCache.setAccessorySettings('u1', { ...DEFAULT_ACCESSORY_SETTINGS, selected_accessory: 'hat' })

    expect(profileCache.getProfile('u1')).toBe(PROFILE)
    expect(profileCache.getAccessorySettings('u1')?.selected_accessory).toBe('hat')
  })

  it("never returns another user's data", () => {
    profileCache.setProfile('u1', PROFILE)
    expect(profileCache.getProfile('u2')).toBeNull()
    expect(profileCache.getProfile(null)).toBeNull()
  })

  it('expires before the signed image URLs do (they last an hour)', () => {
    profileCache.setProfile('u1', PROFILE)
    vi.advanceTimersByTime(44 * 60 * 1000)
    expect(profileCache.getProfile('u1')).toBe(PROFILE)
    vi.advanceTimersByTime(2 * 60 * 1000)
    expect(profileCache.getProfile('u1')).toBeNull()
  })

  it('tells "wears nothing" apart from "not cached" for the worn garment', () => {
    expect(profileCache.getWornGarment('u1')).toBeUndefined()
    profileCache.setWornGarment('u1', null)
    expect(profileCache.getWornGarment('u1')).toBeNull()
    profileCache.setWornGarment('u1', GARMENT)
    expect(profileCache.getWornGarment('u1')).toBe(GARMENT)
    expect(profileCache.getWornGarment('u2')).toBeUndefined()
  })

  it('clear forgets everything (sign-out)', () => {
    profileCache.setProfile('u1', PROFILE)
    profileCache.setAccessorySettings('u1', DEFAULT_ACCESSORY_SETTINGS)
    profileCache.setWornGarment('u1', GARMENT)
    profileCache.clear()
    expect(profileCache.getProfile('u1')).toBeNull()
    expect(profileCache.getAccessorySettings('u1')).toBeNull()
    expect(profileCache.getWornGarment('u1')).toBeUndefined()
  })
})
