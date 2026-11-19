import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/core/supabase/client', () => import('@/test/supabaseMockModule'))
vi.mock('@/core/supabase/storage', () => ({
  storageService: { getPhotoUrl: vi.fn(async (path: string) => `signed:${path}`) },
}))

import { fakeChannel, queryResult, resetSupabaseMock, supabaseMock } from '@/test/supabaseMock'
import { silenceConsole } from '@/test/console'
import { bountyService, catchUrl, CATCH_URL_PATTERN } from './bountyService'

const ID = '123e4567-e89b-12d3-a456-426614174000'

const row = {
  id: ID,
  org_id: 'org',
  hunter_id: 'h',
  target_id: 't',
  hunter_name: 'Hank',
  target_name: 'Tess',
  question_text: 'cats or dogs?',
  status: 'open',
  answer: null,
  created_at: '2026-11-19T10:00:00Z',
  caught_at: null,
}

describe('bountyService', () => {
  beforeEach(() => {
    resetSupabaseMock()
    silenceConsole()
  })

  it('lists bounties newest first and maps them to camelCase', async () => {
    const q = queryResult({ data: [row] })
    supabaseMock.from.mockReturnValue(q)

    const result = await bountyService.listVisible()

    expect(supabaseMock.from).toHaveBeenCalledWith('bounty')
    expect(q.order).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(result[0]).toMatchObject({ id: ID, hunterName: 'Hank', targetName: 'Tess', status: 'open', answer: null })
  })

  it('throws when the list fails', async () => {
    supabaseMock.from.mockReturnValue(queryResult({ error: { message: 'nope' } }))
    await expect(bountyService.listVisible()).rejects.toThrow('nope')
  })

  it('signs the target photo, or returns null without one', async () => {
    supabaseMock.from.mockReturnValueOnce(queryResult({ data: { storage_path: 'org/t/p.jpg' } }))
    expect(await bountyService.getTargetPhotoUrl('t', 'org')).toBe('signed:org/t/p.jpg')

    supabaseMock.from.mockReturnValueOnce(queryResult({ data: null }))
    expect(await bountyService.getTargetPhotoUrl('t', 'org')).toBeNull()
  })

  it('catches a bounty', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: { status: 'caught', hunter_name: 'Hank', question_text: 'q?' }, error: null })

    expect(await bountyService.catchBounty(ID)).toEqual({ status: 'caught', hunterName: 'Hank', questionText: 'q?' })
    expect(supabaseMock.rpc).toHaveBeenCalledWith('catch_bounty', { p_bounty_id: ID })
  })

  it('passes along a catch rejection message', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: { status: 'error', error: "This isn't your bounty." }, error: null })
    expect(await bountyService.catchBounty(ID)).toEqual({ status: 'error', error: "This isn't your bounty." })
  })

  it('records an answer and surfaces rejections', async () => {
    supabaseMock.rpc.mockResolvedValueOnce({ data: { status: 'saved' }, error: null })
    await bountyService.recordAnswer(ID, 'dogs')
    expect(supabaseMock.rpc).toHaveBeenCalledWith('record_bounty_answer', { p_bounty_id: ID, p_answer: 'dogs' })

    supabaseMock.rpc.mockResolvedValueOnce({ data: { status: 'error', error: 'They need to scan your catch code first.' }, error: null })
    await expect(bountyService.recordAnswer(ID, 'dogs')).rejects.toThrow('scan your catch code')
  })

  it('subscribes to the hunter\'s bounties and cleans up', () => {
    const fake = fakeChannel()
    supabaseMock.channel.mockReturnValue(fake.channel)
    const onChange = vi.fn()

    const unsubscribe = bountyService.subscribeToHunts('h', onChange)
    fake.emit('*', 'bounty', row)

    expect(fake.channel.on).toHaveBeenCalledWith('postgres_changes', expect.objectContaining({ filter: 'hunter_id=eq.h' }), onChange)
    expect(onChange).toHaveBeenCalled()
    unsubscribe()
    expect(supabaseMock.removeChannel).toHaveBeenCalledWith(fake.channel)
  })
})

describe('catch URLs', () => {
  it('round-trips through the scanner pattern', () => {
    const url = catchUrl(ID, 'https://me2you.example')
    expect(url).toBe(`https://me2you.example/user/bounties/catch/${ID}`)
    expect(url.match(CATCH_URL_PATTERN)?.[1]).toBe(ID)
  })

  it('does not match claim links', () => {
    expect(`https://x/claim/${ID}`.match(CATCH_URL_PATTERN)).toBeNull()
  })
})
