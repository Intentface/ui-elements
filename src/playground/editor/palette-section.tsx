import { cn } from '@/lib/utils'
import { contrastRatio } from '../lib/oklch'
import { type ModeSeeds, PrimaryFrom } from '../lib/palette'
import { playground, usePlayground } from '../state/theme-store'
import { ColorPairField, ModeHeader, RangeField, Row, Section, Segmented } from '../ui/controls'

type Mode = 'light' | 'dark'

const SEEDS: { key: keyof ModeSeeds; label: string; title: string }[] = [
  { key: 'background', label: 'Background', title: 'The page. Cards lift lighter; a white page darkens instead, so cards stay white.' },
  { key: 'ink', label: 'Ink', title: 'Text and lines' },
  { key: 'accent', label: 'Accent', title: 'Focus, links, charts' },
]

/** A WCAG contrast ratio with its grade: AA for body text is 4.5. */
function Contrast({ a, b }: { a: string; b: string }) {
  const ratio = contrastRatio(a, b)
  const grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large' : 'Fail'
  return (
    <span className="flex flex-1 items-center gap-1.5 pl-1 text-2xs tabular-nums">
      <span className="font-pg-mono text-pg-ink">{ratio.toFixed(1)}</span>
      <span className={cn(grade === 'Fail' ? 'font-semibold text-pg-danger' : 'text-pg-ink-3')}>
        {grade}
      </span>
    </span>
  )
}

type Ground = { page: string; surface: string }
const PAIRS: { label: string; title: string; a: (s: ModeSeeds) => string; b: (g: Ground) => string }[] = [
  { label: 'Ink / page', title: 'Ink on the background', a: (s) => s.ink, b: (g) => g.page },
  { label: 'Ink / card', title: 'Ink on the surface', a: (s) => s.ink, b: (g) => g.surface },
  { label: 'Accent', title: 'Accent on the background', a: (s) => s.accent, b: (g) => g.page },
]

export function PaletteSection() {
  const seeds = usePlayground((s) => s.seeds)
  // The page and the card as generated: contrast may have moved the page.
  const page = usePlayground((s) => s.theme.colors.background)
  const pageDark = usePlayground((s) => s.theme.colorsDark?.background ?? '')
  const surface = usePlayground((s) => s.theme.colors.surface)
  const surfaceDark = usePlayground((s) => s.theme.colorsDark?.surface ?? '')
  const grounds: Record<Mode, { page: string; surface: string }> = {
    light: { page, surface },
    dark: { page: pageDark, surface: surfaceDark },
  }

  return (
    <Section title="Palette">
      <ModeHeader />
      {SEEDS.map(({ key, label, title }) => (
        <Row key={key} label={label} title={title}>
          <ColorPairField
            label={label}
            light={seeds.light[key]}
            dark={seeds.dark[key]}
            onChange={(mode, hex) =>
              playground.updateSeeds(
                (s) => ({ ...s, [mode]: { ...s[mode], [key]: hex } }),
                `seed-${mode}-${key}`,
              )
            }
          />
        </Row>
      ))}
      <RangeField
        label="Surface contrast"
        min={0}
        max={1}
        step={0.01}
        value={seeds.contrast}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(contrast) => playground.updateSeeds((s) => ({ ...s, contrast }), 'seed-contrast')}
      />
      <Row label="Buttons" title="What a primary button is filled with">
        <Segmented
          label="Primary fill"
          className="w-full"
          value={seeds.primaryFrom}
          options={[
            { value: PrimaryFrom.Accent, label: 'Accent' },
            { value: PrimaryFrom.Ink, label: 'Ink' },
          ]}
          onChange={(primaryFrom) => playground.updateSeeds((s) => ({ ...s, primaryFrom }))}
        />
      </Row>
      <div className="space-y-1 pt-1">
        {PAIRS.map((pair) => (
          <div key={pair.label} className="flex items-center gap-3" title={pair.title}>
            <div className="w-20 shrink-0 truncate text-2xs text-pg-ink-3">{pair.label}</div>
            <div className="flex min-w-0 flex-1 gap-2">
              {(['light', 'dark'] as const).map((mode) => {
                const b = pair.b(grounds[mode])
                return b.startsWith('#') ? (
                  <Contrast key={mode} a={pair.a(seeds[mode])} b={b} />
                ) : (
                  <span key={mode} className="flex-1" />
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}
