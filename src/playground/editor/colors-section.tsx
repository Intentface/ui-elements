import { ArrowCounterClockwise } from '@phosphor-icons/react'
import { DERIVE, type ThemeColors } from '@/types/theme'
import { resolveThemeColors } from '@/lib/theme-tokens'
import { playground, usePlayground } from '../state/theme-store'
import { cn } from '@/lib/utils'
import { Button, ColorPairField, ModeHeader, Row, Section } from '../ui/controls'

type Role = Exclude<
  keyof ThemeColors,
  'extended' | 'guidance' | 'rules' | 'mediaEdge'
>

/** The roles the widgets read, grouped the way a designer thinks of them. */
const GROUPS: { title: string; roles: { key: Role; label: string; token: string }[] }[] = [
  {
    title: 'Brand',
    roles: [
      { key: 'primary', label: 'Primary', token: '--td-primary' },
      { key: 'accent', label: 'Accent', token: '--td-accent' },
      { key: 'secondary', label: 'Secondary', token: '--td-secondary' },
    ],
  },
  {
    title: 'Surfaces',
    roles: [
      { key: 'background', label: 'Background', token: '--td-bg' },
      { key: 'surface', label: 'Surface', token: '--td-surface' },
    ],
  },
  {
    title: 'Text',
    roles: [
      { key: 'textPrimary', label: 'Text', token: '--td-text' },
      { key: 'textSecondary', label: 'Secondary', token: '--td-text-secondary' },
      { key: 'textMuted', label: 'Muted', token: '--td-text-muted' },
      { key: 'textEmphasis', label: 'Emphasis', token: '--td-text-emphasis' },
    ],
  },
  {
    title: 'Status',
    roles: [
      { key: 'success', label: 'Success', token: '--td-success' },
      { key: 'warning', label: 'Warning', token: '--td-warning' },
      { key: 'danger', label: 'Danger', token: '--td-danger' },
    ],
  },
]

function ColorRow({ role, label, token }: { role: Role; label: string; token: string }) {
  const light = usePlayground((s) => s.theme.colors[role] ?? '')
  // Dark's override, else what dark derives from light.
  const dark = usePlayground((s) => resolveThemeColors(s.theme, true)[role] ?? '')
  const overridden = usePlayground((s) => {
    const v = s.theme.colorsDark?.[role]
    return v !== undefined && v !== DERIVE
  })

  const set = (mode: 'light' | 'dark', hex: string) =>
    playground.updateTheme(
      (theme) =>
        mode === 'light'
          ? { ...theme, colors: { ...theme.colors, [role]: hex } }
          : { ...theme, colorsDark: { ...theme.colorsDark, [role]: hex } },
      `color-${mode}-${role}`,
    )

  const derive = () =>
    playground.updateTheme((theme) => {
      const { [role]: _, ...rest } = theme.colorsDark ?? {}
      return { ...theme, colorsDark: rest }
    })

  return (
    <Row label={label} title={token}>
      <ColorPairField
        label={label}
        light={light}
        dark={dark}
        darkDerived={!overridden}
        placeholder="auto"
        onChange={set}
      />
      <Button
        size="icon"
        className={cn('size-6', !overridden && 'invisible')}
        title="Derive dark from light"
        aria-label={`Derive dark ${label} from light`}
        disabled={!overridden}
        onClick={derive}
      >
        <ArrowCounterClockwise size={12} />
      </Button>
    </Row>
  )
}

export function ColorsSection() {
  return (
    <Section title="Colors" defaultOpen={false}>
      <ModeHeader trailing />
      {GROUPS.map((group) => (
        <div key={group.title} className="space-y-1.5">
          <div className="pt-1 text-2xs font-medium tracking-wide text-pg-ink-3 uppercase">
            {group.title}
          </div>
          {group.roles.map((r) => (
            <ColorRow key={r.key} role={r.key} label={r.label} token={r.token} />
          ))}
        </div>
      ))}
      <Button
        variant="field"
        size="sm"
        className="w-full"
        onClick={() => playground.resetPaletteToSeeds()}
      >
        Regenerate from palette
      </Button>
    </Section>
  )
}
