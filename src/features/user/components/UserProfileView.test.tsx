import { fireEvent, render, screen } from '@testing-library/react'
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { profileCache } from '@/features/profile-editor/services/profileCache'
import { UserProfileView } from './UserProfileView'

const PROFILE = { profile: { id: 'u1', name: 'sam', status: 'hi', interests: ['art'] } }

vi.mock('@/core/auth', () => ({
  useAuth: () => ({ session: { user: { id: 'u1' } }, signOut: vi.fn(), setUserProfile: vi.fn() }),
}))
vi.mock('@/features/profile-editor/services/profileService', () => ({
  profileService: { getCurrentProfile: () => Promise.resolve(PROFILE) },
}))
vi.mock('@/features/profile-editor/services/accessoryService', () => ({
  accessoryService: { getAccessorySettings: () => new Promise(() => {}) },
}))
vi.mock('./UserMiiPixiPreview', () => ({ UserMiiPixiPreview: () => null }))
vi.mock('./UserPhotoCaptureModal', () => ({ UserPhotoCaptureModal: () => null }))
vi.mock('@/features/claim', () => ({ ClaimScanner: () => null }))
// The edit form loads the bounty opt-in setting.
vi.mock('@/features/games/bounty/services/bountyService', () => ({
  bountyService: {
    getMyStats: vi.fn(async () => ({ optIn: false, price: 50, timesCaught: 0, bucks: 0, goal: 2500, prize: null })),
    setOptIn: vi.fn(async () => {}),
  },
}))

function Customize() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>leave customize</button>
}

describe('UserProfileView editing', () => {
  beforeEach(() => {
    profileCache.clear()
    window.history.replaceState(null, '', '/user/profile')
  })

  it('keeps unsaved edits across a trip to customize avatar, and drops them on cancel', async () => {
    render(
      <BrowserRouter>
        <Routes>
          <Route path="/user/profile" element={<UserProfileView />} />
          <Route path="/user/customize" element={<Customize />} />
        </Routes>
      </BrowserRouter>,
    )

    fireEvent.click(await screen.findByText('edit profile', { selector: 'button' }))
    fireEvent.change(screen.getByLabelText(/^name/), { target: { value: 'alex' } })
    fireEvent.click(screen.getByText('customize avatar'))
    fireEvent.click(await screen.findByText('leave customize'))

    expect(await screen.findByLabelText(/^name/)).toHaveProperty('value', 'alex')

    fireEvent.click(screen.getByText('cancel'))
    fireEvent.click(screen.getByText('edit profile', { selector: 'button' }))
    expect(screen.getByLabelText(/^name/)).toHaveProperty('value', 'sam')
  })
})
