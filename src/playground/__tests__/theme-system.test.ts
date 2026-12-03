import { describe, expect, it } from 'vitest'
import { validateTheme } from '@shared/lib/theme-2-schema'
import { TD_TOKEN_NAMES } from '@shared/lib/view-theme'
import { themeToScopedTokens } from '@/lib/theme-tokens'
import { fontByFamily } from '../lib/fonts'
import { contrastRatio, hexToOklch, mix, oklchToHex } from '../lib/oklch'
import { paletteFromSeeds, PrimaryFrom, type PaletteSeeds } from '../lib/palette'
import { PRESETS } from '../lib/presets'
import { themeCssExport } from '../lib/export'
import { themeCss } from '../theme-styles'

const HEX = /^#[0-9a-f]{6}$/

describe('oklch', () => {
  it('round-trips sRGB colours', () => {
    for (const hex of ['#000000', '#ffffff', '#2563eb', '#f0565a', '#3d755d']) {
      expect(oklchToHex(hexToOklch(hex))).toBe(hex)
    }
  })

  it('pulls an out-of-gamut colour back into sRGB', () => {
    expect(oklchToHex({ l: 0.7, c: 0.4, h: 140 })).toMatch(HEX)
  })

  it('mixes from one end to the other', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000')
    expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff')
  })
})

describe('palette from seeds', () => {
  const seeds: PaletteSeeds = {
    light: { background: '#ffffff', ink: '#18181b', accent: '#2563eb' },
    dark: { background: '#0c0c0e', ink: '#f4f4f5', accent: '#60a5fa' },
    contrast: 0.3,
    primaryFrom: PrimaryFrom.Accent,
  }

  it('derives every colour role as hex, in both modes', () => {
    for (const mode of ['light', 'dark'] as const) {
      const colors = paletteFromSeeds(seeds, mode)
      for (const role of [
        'primary',
        'secondary',
        'accent',
        'background',
        'surface',
        'textPrimary',
        'textSecondary',
        'textMuted',
        'textEmphasis',
        'danger',
        'success',
        'warning',
      ] as const) {
        expect(colors[role], `${mode} ${role}`).toMatch(HEX)
      }
    }
  })

  it('keeps text readable: secondary text passes AA on the page', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = paletteFromSeeds(seeds, mode)
      expect(contrastRatio(c.textSecondary, c.background)).toBeGreaterThan(4.5)
      expect(contrastRatio(c.textPrimary, c.surface)).toBeGreaterThan(7)
    }
  })

  it('lifts a surface off the page, more with more contrast, in both modes', () => {
    for (const mode of ['light', 'dark'] as const) {
      const step = (contrast: number) => {
        const c = paletteFromSeeds({ ...seeds, contrast }, mode)
        return hexToOklch(c.surface).l - hexToOklch(c.background).l
      }
      expect(step(0), mode).toBeGreaterThan(0)
      expect(step(1), mode).toBeGreaterThan(step(0.2))
    }
  })

  it('keeps a white card white, and sinks the page instead', () => {
    const c = paletteFromSeeds({ ...seeds, contrast: 0.6 }, 'light')
    expect(hexToOklch(c.surface).l).toBeGreaterThan(0.99)
    expect(hexToOklch(c.background).l).toBeLessThan(0.97)
  })

  it('fills buttons with the ink when asked', () => {
    const c = paletteFromSeeds({ ...seeds, primaryFrom: PrimaryFrom.Ink }, 'light')
    expect(c.primary).toBe(seeds.light.ink)
  })
})

describe('presets', () => {
  it.each(PRESETS.map((p) => [p.theme.name, p] as const))(
    '%s is a valid theme with known fonts and a full dark palette',
    (_, preset) => {
      const { errors } = validateTheme(preset.theme)
      expect(errors).toEqual([])
      expect(fontByFamily(preset.theme.typography.headingFont)).toBeDefined()
      expect(fontByFamily(preset.theme.typography.bodyFont)).toBeDefined()
      const dark = themeToScopedTokens(preset.theme, { dark: true })
      expect(dark['--td-bg']).toBe(preset.seeds.dark.background)
    },
  )

  it('have unique ids', () => {
    const ids = PRESETS.map((p) => p.theme.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('emitted CSS', () => {
  const theme = PRESETS[0].theme

  it('themes the preview: every token for both modes', () => {
    const css = themeCss(theme)
    expect(css).toContain('[data-pg-scope="light"]{')
    expect(css).toContain('[data-pg-scope="dark"]{')
    for (const name of TD_TOKEN_NAMES) expect(css).toContain(`${name}:`)
  })

  it('exports plain CSS with light, dark and the overrides layer', () => {
    const css = themeCssExport({
      ...theme,
      components: { 'button-default': { textTransform: 'uppercase' } },
    })
    expect(css).toMatch(/^:root \{/m)
    expect(css).toContain('[data-dark="true"] {')
    expect(css).toContain('@layer td-components')
    expect(css).toContain('text-transform: uppercase;')
  })
})
