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
  reward: null,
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

  it('catches a bounty and reports the split and new price', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: { status: 'caught', hunter_name: 'Hank', question_text: 'q?', reward: 100, payout: 50, new_price: 250 },
      error: null,
    })

    expect(await bountyService.catchBounty(ID)).toEqual({
      status: 'caught',
      hunterName: 'Hank',
      questionText: 'q?',
      payout: 50,
      newPrice: 250,
      prizeCode: null,
    })
    expect(supabaseMock.rpc).toHaveBeenCalledWith('catch_bounty', { p_bounty_id: ID })
  })

  it('passes along a prize code when the catch hit the goal', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: { status: 'caught', hunter_name: 'Hank', question_text: 'q?', reward: 2500, payout: 1250, new_price: 2500, prize_code: 'K7QZ' },
      error: null,
    })
    expect(await bountyService.catchBounty(ID)).toMatchObject({ prizeCode: 'K7QZ' })
  })

  it('reports a zero payout when the pair already settled up', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: { status: 'caught', hunter_name: 'Hank', question_text: 'q?', reward: null, payout: 0, new_price: 100 },
      error: null,
    })
    expect(await bountyService.catchBounty(ID)).toMatchObject({ payout: 0, newPrice: 100 })
  })

  it('maps the caller\'s stats', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: { opt_in: true, price: 250, times_caught: 2, bucks: 75, goal: 2500, prize: { code: 'K7QZ', status: 'issued' } },
      error: null,
    })
    expect(await bountyService.getMyStats()).toEqual({
      optIn: true,
      price: 250,
      timesCaught: 2,
      bucks: 75,
      goal: 2500,
      prize: { code: 'K7QZ', status: 'issued' },
    })
    expect(supabaseMock.rpc).toHaveBeenCalledWith('my_bounty_stats')
  })

  it('defaults to opted out when stats are empty', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: null, error: null })
    expect(await bountyService.getMyStats()).toMatchObject({ optIn: false, goal: 2500, prize: null })
  })

  it('saves the opt-in setting and throws on failure', async () => {
    supabaseMock.rpc.mockResolvedValueOnce({ data: null, error: null })
    await bountyService.setOptIn(true)
    expect(supabaseMock.rpc).toHaveBeenCalledWith('set_bounty_opt_in', { p_opt_in: true })

    supabaseMock.rpc.mockResolvedValueOnce({ data: null, error: { message: 'nope' } })
    await expect(bountyService.setOptIn(false)).rejects.toThrow('nope')
  })

  it('maps open-hunt payouts by bounty id', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: [{ bounty_id: ID, payout: 25 }], error: null })
    expect([...(await bountyService.getOpenPayouts())]).toEqual([[ID, 25]])
    expect(supabaseMock.rpc).toHaveBeenCalledWith('my_open_bounty_payouts')
  })

  it('loads the kiosk board as a map of user id to price', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: [{ user_id: 'a', price: 50 }, { user_id: 'b', price: 2500 }], error: null })
    const board = await bountyService.getBoard()
    expect(supabaseMock.rpc).toHaveBeenCalledWith('get_bounty_board')
    expect([...board]).toEqual([['a', 50], ['b', 2500]])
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
