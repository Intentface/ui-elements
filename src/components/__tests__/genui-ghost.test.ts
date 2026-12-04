// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { genUiCatalog } from '@shared/lib/genui/catalog'
import { GENUI_EXAMPLES } from '@/components/genui/examples'
import {
  DRAWN_FROM,
  forgetShapes,
  ghostProps,
  rememberedCount,
  rememberShape,
} from '@/components/genui/ghost'

type Type = keyof typeof genUiCatalog.components & string
const TYPES = Object.keys(genUiCatalog.components) as Type[]
const fallback = (_prop: string, n: number) => n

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

describe('ghostProps', () => {
  const DRAWINGS = TYPES.filter((type) => type in DRAWN_FROM)
  it.each(TYPES.filter((type) => !DRAWINGS.includes(type)))(
    'stands in for every prop %s needs before any is written',
    (type) => {
      expect(ghostProps(type, {}, fallback)).not.toBeNull()
    },
  )

  it.each(DRAWINGS)('keeps %s in its drawn shape until its data is written', (type) => {
    expect(ghostProps(type, {}, fallback)).toBeNull()
  })

  it('draws every example element as written, its bindings stood in for', () => {
    for (const { example } of Object.values(GENUI_EXAMPLES)) {
      for (const element of Object.values(example.elements)) {
        const type = element.type as Type
        const definition = genUiCatalog.components[type] as { bind?: readonly string[] }
        const bound = { ...element.props } as Record<string, unknown>
        for (const prop of definition.bind ?? []) {
          if (bound[prop] !== undefined) bound[prop] = { $data: `x.${prop}` }
        }
        expect(ghostProps(type, element.props, fallback), type).not.toBeNull()
        const drawing = DRAWN_FROM[type]
        if (drawing && bound[drawing] !== element.props[drawing]) continue
        expect(ghostProps(type, bound, fallback), `${type}, bound`).not.toBeNull()
      }
    }
  })

  it('keeps what a half-written element has so far', () => {
    const drawn = ghostProps(
      'KeyValue',
      { items: [{ label: 'Owner', value: 'Sales' }, { label: 'Upd' }] },
      fallback,
    )
    // The half-written row goes; the whole one stays.
    expect(drawn?.items).toEqual([{ label: 'Owner', value: 'Sales' }])
  })

  it('drops an enum cut off mid-word', () => {
    const drawn = ghostProps('Callout', { tone: 'warn', title: 'Heads u' }, fallback)
    expect(drawn?.title).toBe('Heads u')
    expect(drawn?.tone).toBeUndefined()
  })
})
