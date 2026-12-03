import type { ThemeColors } from '@/types/theme'
import { hexToOklch, mix, oklchToHex, shiftLightness } from './oklch'

/**
 * A palette from a handful of choices: a background, an ink and an accent per
 * mode, plus how far surfaces step off the page. The same idea as an
 * interface theme's seeds: three colours carry a whole palette, and the
 * derived roles (surface, secondary and muted text, emphasis) stay in
 * proportion to whatever is picked.
 */
export interface ModeSeeds {
  background: string
  ink: string
  accent: string
}

export const PrimaryFrom = {
  /** Default buttons and badges are filled with the accent. */
  Accent: 'accent',
  /** They are filled with the ink: a quieter, editorial look. */
  Ink: 'ink',
} as const
export type PrimaryFrom = (typeof PrimaryFrom)[keyof typeof PrimaryFrom]

export interface PaletteSeeds {
  light: ModeSeeds
  dark: ModeSeeds
  /** 0 to 1: how far a surface steps off the background. */
  contrast: number
  primaryFrom: PrimaryFrom
}

/** Status hues, tuned per mode: a green that reads on white is dull on black. */
const STATUS = {
  light: { danger: '#dc2626', success: '#16a34a', warning: '#d97706' },
  dark: { danger: '#f87171', success: '#4ade80', warning: '#fbbf24' },
} as const

export function paletteFromSeeds(
  seeds: PaletteSeeds,
  mode: 'light' | 'dark',
): ThemeColors {
  const { background: seed, ink, accent } = seeds[mode]
  const dark = mode === 'dark'
  // A raised level is lighter, in both modes: a card lifts off the page. In
  // light that keeps content on the brightest, most readable ground. Where
  // the seed has no room left to lighten (a white page), the page sinks by
  // what the card could not rise, so the card stays white and the step still
  // shows. Dark needs a bigger step to be seen.
  const lift = (0.02 + seeds.contrast * 0.1) * (dark ? 1.4 : 0.8)
  const room = Math.max(0, 0.995 - hexToOklch(seed).l)
  const rise = Math.min(lift, room)
  const surface = shiftLightness(seed, rise)
  const background = rise < lift ? shiftLightness(seed, rise - lift) : seed
  const inkL = hexToOklch(ink)
  return {
    primary: seeds.primaryFrom === PrimaryFrom.Ink ? ink : accent,
    secondary: mix(ink, background, 0.35),
    accent,
    background,
    surface,
    textPrimary: ink,
    textSecondary: mix(ink, background, 0.28),
    textMuted: mix(ink, background, 0.5),
    textEmphasis: oklchToHex({ ...inkL, l: inkL.l + (dark ? 0.04 : -0.04) }),
    mediaEdge: 'transparent',
    ...STATUS[mode],
  }
}

/** Both palettes, in the shape a theme stores them: light, and dark in full. */
export function themeColorsFromSeeds(seeds: PaletteSeeds): {
  colors: ThemeColors
  colorsDark: Record<string, string>
} {
  const light = paletteFromSeeds(seeds, 'light')
  const dark = paletteFromSeeds(seeds, 'dark')
  return {
    colors: light,
    colorsDark: Object.fromEntries(
      Object.entries(dark).filter(([, value]) => typeof value === 'string'),
    ) as Record<string, string>,
  }
}
