// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  forgetShapes,
  rememberedCount,
  rememberShape,
} from '@/components/genui/ghost'

const STORAGE_KEY = 'genui.view.shapes'

beforeEach(() => {
  vi.useFakeTimers()
  forgetShapes()
})

afterEach(() => {
  forgetShapes()
  vi.useRealTimers()
})

describe('forgetShapes', () => {
  it('does not let a write that was waiting put the counts back', () => {
    rememberShape('file_a', 'table', { rows: [1, 2, 3] })
    // Signed out before the write happened.
    forgetShapes()
    vi.advanceTimersByTime(5_000)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(rememberedCount('file_a', 'table', 'rows', 5)).toBe(5)
  })

  it('leaves the next count free to be written', () => {
    rememberShape('file_a', 'table', { rows: [1, 2, 3] })
    forgetShapes()
    rememberShape('file_b', 'list', { rows: [1, 2] })
    vi.advanceTimersByTime(5_000)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([
      ['file_b:list:rows', 2],
    ])
  })
})
