import type {
  CardStyle,
  ShadowLevel,
  SpacingDensity,
  ThemeDefinition,
} from '@/types/theme'
import { DEFAULT_SECTION_TEMPLATES } from '@shared/lib/default-themes'
import { FONTS } from './fonts'
import { type PaletteSeeds, PrimaryFrom, themeColorsFromSeeds } from './palette'

/** A starting point: a whole theme, and the seeds its palette came from. */
export interface Preset {
  theme: ThemeDefinition
  seeds: PaletteSeeds
}

const font = (name: string) => {
  const found = FONTS.find((f) => f.name === name)
  if (!found) throw new Error(`Unknown preset font: ${name}`)
  return found.family
}

interface PresetInput {
  id: string
  name: string
  description: string
  seeds: PaletteSeeds
  headingFont: string
  bodyFont: string
  scale: number
  baseSizeRem?: number
  headingWeight: number
  bodyWeight?: number
  cornerRadius: number
  depth: number
  shadowLevel?: ShadowLevel
  density?: SpacingDensity
  /** Negative space, as a multiple of the widgets' spacing unit. */
  space: number
  cardStyle?: CardStyle
  /** The Card widget's border, in px. */
  cardBorder?: number
}

function preset(input: PresetInput): Preset {
  const { colors, colorsDark } = themeColorsFromSeeds(input.seeds)
  return {
    seeds: input.seeds,
    theme: {
      id: `theme-${input.id}`,
      name: input.name,
      description: input.description,
      kind: 'single-pager',
      version: '2.0',
      slug: input.id,
      colors: { ...colors, extended: {} },
      colorsDark,
      typography: {
        headingFont: font(input.headingFont),
        bodyFont: font(input.bodyFont),
        scale: input.scale,
        baseSizeRem: input.baseSizeRem ?? 0.9375,
        headingWeight: input.headingWeight,
        bodyWeight: input.bodyWeight ?? 400,
      },
      spacing: {
        density: input.density ?? 'normal',
        space: input.space,
        sectionGapRem: 0,
        contentPaddingRem: 2,
      },
      shape: {
        cornerRadius: input.cornerRadius,
        shadowLevel: input.shadowLevel ?? 'none',
        depth: input.depth,
      },
      cards: {
        style: input.cardStyle ?? 'outlined',
        borderWidth: input.cardBorder ?? 1,
        opacity: 0.05,
      },
      images: {
        cornerRadius: input.cornerRadius,
        border: false,
        shadow: false,
      },
      components: {},
      hooks: {},
      sectionTemplates: DEFAULT_SECTION_TEMPLATES,
    },
  }
}

/**
 * Starting points after well-known product looks, built from their published
 * design notes (colour, type, corners, elevation). Proprietary faces are
 * replaced with the nearest open one: SF Pro is the system face on Apple
 * devices, and Inter stands in for Söhne, Anthropic Sans and OpenAI Sans.
 */
export const PRESETS: readonly Preset[] = [
  preset({
    id: 'intentface',
    name: 'Intentface',
    description:
      'Dark first. Ink buttons, pill controls, soft 16px cards with no border or shadow, Intent Sans.',
    seeds: {
      light: { background: '#e8e8ea', ink: '#18181c', accent: '#14657b' },
      dark: { background: '#18181c', ink: '#fafafa', accent: '#ade8f5' },
      contrast: 0.15,
      primaryFrom: PrimaryFrom.Ink,
    },
    headingFont: 'Intent Sans',
    bodyFont: 'Intent Sans',
    scale: 1.25,
    baseSizeRem: 1,
    headingWeight: 500,
    cornerRadius: 16,
    depth: 0,
    space: 1.25,
    density: 'spacious',
    cardBorder: 0,
  }),
  preset({
    id: 'apple',
    name: 'Apple',
    description:
      'White cards on parchment, one action blue, pill buttons, the system face at 17px.',
    seeds: {
      light: { background: '#ffffff', ink: '#1d1d1f', accent: '#0066cc' },
      dark: { background: '#161617', ink: '#f5f5f7', accent: '#2997ff' },
      contrast: 0.2,
      primaryFrom: PrimaryFrom.Accent,
    },
    headingFont: 'System',
    bodyFont: 'System',
    scale: 1.2,
    baseSizeRem: 1.0625,
    headingWeight: 600,
    cornerRadius: 18,
    depth: 0,
    space: 1.35,
    density: 'spacious',
  }),
  preset({
    id: 'claude',
    name: 'Claude',
    description:
      'A warm cream page, near-white cards on hairlines, ink buttons, one terracotta accent, a quiet sans.',
    seeds: {
      light: { background: '#faf9f5', ink: '#141413', accent: '#c96442' },
      dark: { background: '#262624', ink: '#faf9f5', accent: '#d97757' },
      // The page and a card are nearly one colour; the hairline separates them.
      contrast: 0.05,
      primaryFrom: PrimaryFrom.Ink,
    },
    headingFont: 'Inter',
    bodyFont: 'Inter',
    scale: 1.2,
    baseSizeRem: 1,
    headingWeight: 600,
    cornerRadius: 10,
    depth: 0,
    space: 1.1,
  }),
  preset({
    id: 'linear',
    name: 'Linear',
    description:
      'Neutral greys from the app, a quiet lit edge on cards, one indigo accent, dense type.',
    seeds: {
      light: { background: '#ffffff', ink: '#1c1c1e', accent: '#5e6ad2' },
      dark: { background: '#121213', ink: '#e4e5e7', accent: '#606acc' },
      contrast: 0.12,
      primaryFrom: PrimaryFrom.Accent,
    },
    headingFont: 'Inter',
    bodyFont: 'Inter',
    scale: 1.2,
    baseSizeRem: 0.875,
    headingWeight: 600,
    cornerRadius: 12,
    depth: 0.4,
    space: 0.875,
    shadowLevel: 'sm',
    density: 'compact',
  }),
  preset({
    id: 'stripe',
    name: 'Stripe',
    description:
      'Deep navy on white, blurple actions with white text, a grotesk, small corners, flat white cards.',
    seeds: {
      light: { background: '#f7fafc', ink: '#0a2540', accent: '#533afd' },
      dark: { background: '#0f1736', ink: '#f6f9fc', accent: '#635bff' },
      contrast: 0.15,
      primaryFrom: PrimaryFrom.Accent,
    },
    headingFont: 'Helvetica',
    bodyFont: 'Helvetica',
    scale: 1.2,
    baseSizeRem: 0.9375,
    headingWeight: 500,
    cornerRadius: 6,
    depth: 0,
    space: 1,
    cardBorder: 0,
  }),
  preset({
    id: 'chatgpt',
    name: 'ChatGPT',
    description:
      'Monochrome. Black buttons, hairlines for elevation, everything you press is a pill.',
    seeds: {
      light: { background: '#ffffff', ink: '#0d0d0d', accent: '#1e60e4' },
      dark: { background: '#212121', ink: '#ececec', accent: '#5b8def' },
      contrast: 0.23,
      primaryFrom: PrimaryFrom.Ink,
    },
    headingFont: 'Inter',
    bodyFont: 'Inter',
    scale: 1.2,
    baseSizeRem: 1,
    headingWeight: 600,
    cornerRadius: 16,
    depth: 0,
    space: 1.1,
  }),
]

export const DEFAULT_PRESET = PRESETS[0]
