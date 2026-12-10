import { describe, expect, it } from 'vitest'
import { buildBountyPayload } from './bountyPayload'

describe('buildBountyPayload', () => {
  it('carries the target and question for accept_bounty', () => {
    const payload = buildBountyPayload(
      { id: 't1', name: 'Tess', photoUrl: 'p.jpg', accessory: null, price: 50 },
      { id: 'q07', text: "what's your go-to coffee order?" },
    )
    expect(payload).toMatchObject({
      version: '1.0',
      type: 'bounty',
      data: { game_id: 'bounty', target_id: 't1', question_id: 'q07', question_text: "what's your go-to coffee order?" },
    })
    expect(payload.display.description).toContain('Tess')
  })
})
