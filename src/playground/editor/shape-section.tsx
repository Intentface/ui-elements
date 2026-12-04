import type { ShadowLevel, SpacingDensity, ThemeDefinition } from '@/types/theme'
import { themeSpace } from '@shared/lib/view-theme'
import { playground, usePlayground } from '../state/theme-store'
import { RangeField, Row, Section, Segmented } from '../ui/controls'

function useSet<K extends 'shape' | 'spacing' | 'cards' | 'images'>(key: K) {
  return (patch: Partial<ThemeDefinition[K]>, coalesce?: string) =>
    playground.updateTheme(
      (theme) => ({ ...theme, [key]: { ...theme[key], ...patch } }),
      coalesce,
    )
}

export function ShapeSection() {
  const shape = usePlayground((s) => s.theme.shape)
  const density = usePlayground((s) => s.theme.spacing.density)
  const space = usePlayground((s) => themeSpace(s.theme))
  const borderWidth = usePlayground((s) => s.theme.cards.borderWidth)
  const imageRadius = usePlayground((s) => s.theme.images.cornerRadius)
  const setShape = useSet('shape')
  const setSpacing = useSet('spacing')
  const setCards = useSet('cards')
  const setImages = useSet('images')

  return (
    <Section title="Shape & space">
      <RangeField
        label="Corner radius"
        min={0}
        max={24}
        step={1}
        value={shape.cornerRadius}
        format={(v) => `${v}px`}
        onChange={(cornerRadius) => setShape({ cornerRadius }, 'shape-corner')}
      />
      <RangeField
        label="Depth"
        min={0}
        max={1}
        step={0.05}
        value={shape.depth ?? 0}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(depth) => setShape({ depth }, 'shape-depth')}
      />
      <RangeField
        label="Motion"
        min={0}
        max={2}
        step={0.05}
        value={shape.motion ?? 1}
        format={(v) => (v === 0 ? 'Still' : `${Math.round(v * 100)}%`)}
        onChange={(motion) => setShape({ motion }, 'shape-motion')}
      />
      <RangeField
        label="Space"
        min={0.75}
        max={1.5}
        step={0.05}
        value={space}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(next) => setSpacing({ space: next }, 'spacing-space')}
      />
      <Row label="Controls" title="Control height">
        <Segmented<SpacingDensity>
          label="Control height"
          fit
          value={density}
          options={[
            { value: 'compact', label: 'Compact' },
            { value: 'normal', label: 'Normal' },
            { value: 'spacious', label: 'Spacious' },
          ]}
          onChange={(next) => setSpacing({ density: next })}
        />
      </Row>
      <Row label="Shadow" title="--td-shadow">
        <Segmented<ShadowLevel>
          label="Shadow"
          fit
          value={shape.shadowLevel}
          options={[
            { value: 'none', label: 'None' },
            { value: 'sm', label: 'S' },
            { value: 'md', label: 'M' },
            { value: 'lg', label: 'L' },
          ]}
          onChange={(shadowLevel) => setShape({ shadowLevel })}
        />
      </Row>
      <RangeField
        label="Card border"
        min={0}
        max={3}
        step={0.5}
        value={borderWidth}
        format={(v) => `${v}px`}
        onChange={(w) => setCards({ borderWidth: w }, 'cards-border')}
      />
      <RangeField
        label="Image corner"
        min={0}
        max={32}
        step={1}
        value={imageRadius}
        format={(v) => `${v}px`}
        onChange={(cornerRadius) => setImages({ cornerRadius }, 'images-corner')}
      />
    </Section>
  )
}
