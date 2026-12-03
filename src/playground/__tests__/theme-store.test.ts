// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PRESETS } from '../lib/presets'
import { playground } from '../state/theme-store'
import { readShareHash, shareUrl } from '../lib/export'

const corner = () => playground.getState().theme.shape.cornerRadius

describe('theme store', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] })
    playground.applyPreset(PRESETS[0])
    while (playground.canUndo()) playground.undo()
    playground.applyPreset(PRESETS[0])
  })

  const setCorner = (value: number, coalesce?: string) =>
    playground.updateTheme(
      (t) => ({ ...t, shape: { ...t.shape, cornerRadius: value } }),
      coalesce,
    )

  it('makes one undo step of a continuous gesture', () => {
    const before = corner()
    for (let r = 1; r <= 10; r++) {
      setCorner(r, 'drag')
      vi.advanceTimersByTime(16)
    }
    expect(corner()).toBe(10)
    playground.undo()
    expect(corner()).toBe(before)
  })

  it('separates gestures that pause', () => {
    setCorner(3, 'drag')
    vi.advanceTimersByTime(2000)
    setCorner(9, 'drag')
    playground.undo()
    expect(corner()).toBe(3)
    playground.redo()
    expect(corner()).toBe(9)
  })

  it('regenerates both palettes when a seed changes', () => {
    playground.updateSeeds((s) => ({
      ...s,
      dark: { ...s.dark, accent: '#ff0000' },
    }))
    const { theme } = playground.getState()
    expect(theme.colorsDark?.accent).toBe('#ff0000')
    expect(theme.colors.accent).toBe(PRESETS[0].seeds.light.accent)
  })

  it('leaves untouched slices referentially equal, so selectors stay quiet', () => {
    const typography = playground.getState().theme.typography
    setCorner(12)
    expect(playground.getState().theme.typography).toBe(typography)
  })
})

describe('share links', () => {
  it('round-trip the theme and its seeds through the URL hash', async () => {
    vi.useRealTimers()
    const state = playground.getState()
    const url = await shareUrl(state)
    const shared = await readShareHash(new URL(url).hash)
    expect(shared?.theme).toEqual(state.theme)
    expect(shared?.seeds).toEqual(state.seeds)
  })

  it('ignore a hash that is not a theme', async () => {
    expect(await readShareHash('#theme=not-base64!')).toBeNull()
    expect(await readShareHash('#other')).toBeNull()
  })
})
