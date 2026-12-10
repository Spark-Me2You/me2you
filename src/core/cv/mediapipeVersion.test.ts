import { describe, expect, it } from 'vitest'
import packageJson from '../../../package.json?raw'
import handLandmarkerLoader from './cursor/handLandmarkerLoader.ts?raw'
import mediapipeLoader from './mediapipe-loader.ts?raw'

// The JS comes from npm and the WASM from a CDN URL; the two have to match.
describe('MediaPipe version', () => {
  const pinned: string = JSON.parse(packageJson).dependencies['@mediapipe/tasks-vision']

  it('is pinned exactly in package.json', () => {
    expect(pinned).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it.each([
    ['mediapipe-loader', mediapipeLoader],
    ['handLandmarkerLoader', handLandmarkerLoader],
  ])('%s loads the WASM for that version', (_name, source) => {
    const urls = [...source.matchAll(/tasks-vision@([\d.]+)\/wasm/g)].map((m) => m[1])

    expect(urls.length).toBeGreaterThan(0)
    expect([...new Set(urls)]).toEqual([pinned])
  })
})
