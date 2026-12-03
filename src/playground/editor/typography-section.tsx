import { CaretDown } from '@phosphor-icons/react'
import {
  FONTS,
  FontCategory,
  familyLabel,
  fontByFamily,
  loadFontNamePreviews,
  previewFamily,
} from '../lib/fonts'
import { playground, usePlayground } from '../state/theme-store'
import { typeSizes } from '@shared/lib/view-theme'
import { MenuItem, Popover, RangeField, Row, Section } from '../ui/controls'

/** Named modular scales: the ratio between one type size and the next. */
const SCALES = [
  { value: 1.067, label: 'Minor second' },
  { value: 1.125, label: 'Major second' },
  { value: 1.2, label: 'Minor third' },
  { value: 1.25, label: 'Major third' },
  { value: 1.333, label: 'Perfect fourth' },
  { value: 1.414, label: 'Augmented fourth' },
  { value: 1.5, label: 'Perfect fifth' },
] as const

const SCALE_STEP = 0.005
const namedScale = (ratio: number) =>
  SCALES.find((scale) => Math.abs(scale.value - ratio) < 0.0005)

/**
 * The ratio the bar lands on. Most of the classic ratios (1.067, 1.333,
 * 1.414) sit between the bar's steps, so the step nearest each one stands
 * for it; any other step is itself, without the float noise of adding
 * 0.005s. One step per name, so the arrow keys still walk past it.
 */
function snapScale(ratio: number): number {
  const near = SCALES.find((scale) => Math.abs(scale.value - ratio) <= SCALE_STEP / 2)
  return near ? near.value : Math.round(ratio * 1000) / 1000
}

function FontPicker({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (family: string) => void
  label: string
}) {
  const current = fontByFamily(value)
  return (
    <Popover
      className="max-h-80 w-60 overflow-y-auto pg-scroll"
      rootClassName="w-full"
      trigger={({ open, toggle, ref }) => (
        // Drawn as the Select widget: a menu of typefaces needs each shown
        // in itself, which a native select can't do.
        <span className="td-select-wrap">
          <button
            ref={ref}
            type="button"
            aria-label={label}
            aria-expanded={open}
            onPointerEnter={() => loadFontNamePreviews()}
            onClick={toggle}
            className="td-select flex items-center text-left"
          >
            <span
              className="min-w-0 flex-1 truncate"
              style={{ fontFamily: current ? previewFamily(current) : value }}
            >
              {familyLabel(value)}
            </span>
          </button>
          <CaretDown size={14} aria-hidden="true" className="td-select-caret" />
        </span>
      )}
    >
      {(close) =>
        Object.values(FontCategory).map((category) => (
          <div key={category} role="menu" aria-label={category}>
            <div className="px-2 pt-2 pb-1 text-[10px] font-medium tracking-wide text-pg-ink-3 uppercase">
              {category}
            </div>
            {FONTS.filter((f) => f.category === category).map((font) => (
              <MenuItem
                key={font.name}
                selected={font.family === value}
                style={{ fontFamily: previewFamily(font), fontSize: 14 }}
                onSelect={() => {
                  onChange(font.family)
                  close()
                }}
              >
                {font.name}
              </MenuItem>
            ))}
          </div>
        ))
      }
    </Popover>
  )
}

/** The sizes the scale produces, as a reader sees them, in pixels. */
function TypeRamp() {
  const base = usePlayground((s) => s.theme.typography.baseSizeRem)
  const scale = usePlayground((s) => s.theme.typography.scale)
  const sizes = typeSizes(base, scale)
  const steps = (['h1', 'h2', 'h3', 'body', 'small'] as const).map((name) => ({
    name,
    size: sizes[name],
  }))
  return (
    <div className="rounded-md bg-pg-field p-1.5">
      {/* The ratio's name, where it has one: the bar's readout is its number. */}
      <div className="px-1 pb-1.5 text-2xs text-pg-ink-3">
        {namedScale(scale)?.label ?? 'Custom ratio'}
      </div>
      <div className="grid grid-cols-5 gap-1">
        {steps.map((step) => (
          <div key={step.name} className="text-center">
            <div className="font-pg-mono text-2xs text-pg-ink tabular-nums">
              {Math.round(step.size * 16 * 10) / 10}
            </div>
            <div className="text-[10px] text-pg-ink-3">{step.name}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function WeightField({
  value,
  onChange,
  label,
  min,
  max,
}: {
  value: number
  onChange: (value: number) => void
  label: string
  min: number
  max: number
}) {
  return (
    <RangeField
      label={label}
      min={min}
      max={max}
      step={50}
      value={value}
      onChange={onChange}
    />
  )
}

export function TypographySection() {
  const t = usePlayground((s) => s.theme.typography)
  const set = (patch: Partial<typeof t>, coalesce?: string) =>
    playground.updateTheme(
      (theme) => ({ ...theme, typography: { ...theme.typography, ...patch } }),
      coalesce,
    )
  return (
    <Section title="Typography">
      <Row label="Headings">
        <FontPicker
          label="Heading font"
          value={t.headingFont}
          onChange={(headingFont) => set({ headingFont })}
        />
      </Row>
      <Row label="Body">
        <FontPicker
          label="Body font"
          value={t.bodyFont}
          onChange={(bodyFont) => set({ bodyFont })}
        />
      </Row>
      <RangeField
        label="Base size"
        min={0.75}
        max={1.25}
        step={0.0625 / 2}
        value={t.baseSizeRem}
        format={(v) => `${Math.round(v * 16 * 10) / 10}px`}
        onChange={(baseSizeRem) => set({ baseSizeRem }, 'type-base')}
      />
      <RangeField
        label="Scale"
        min={1.05}
        max={1.5}
        step={SCALE_STEP}
        value={t.scale}
        format={(v) => `${v.toFixed(3)}×`}
        onChange={(scale) => set({ scale: snapScale(scale) }, 'type-scale')}
      />
      <TypeRamp />
      <WeightField
          label="Heading weight"
          min={300}
          max={900}
          value={t.headingWeight}
          onChange={(headingWeight) => set({ headingWeight }, 'type-hw')}
        />
      <WeightField
          label="Body weight"
          min={300}
          max={600}
          value={t.bodyWeight}
          onChange={(bodyWeight) => set({ bodyWeight }, 'type-bw')}
        />
    </Section>
  )
}
