import * as React from 'react'
import { cn } from '@/lib/utils'

function normalizeHex(text: string): string | null {
  const v = text.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{3}$/.test(v)) return `#${v[0]}${v[0]}${v[1]}${v[1]}${v[2]}${v[2]}`
  if (/^[0-9a-f]{6}$/.test(v)) return `#${v}`
  return null
}

interface ColorPartProps {
  value: string
  onChange: (hex: string) => void
  label: string
  placeholder?: string
  disabled?: boolean
  /** Drawn quieter: a value worked out from another, not picked. */
  derived?: boolean
}

/**
 * A swatch and its hex. The swatch opens the platform's picker (a native
 * colour input lies invisibly over it, so the picker, keyboard and screen
 * readers come free); the hex applies as soon as it holds a whole colour, so
 * typing previews live, and settles on blur or Enter.
 */
function ColorPart({ value, onChange, label, placeholder, disabled, derived }: ColorPartProps) {
  const hex = normalizeHex(value)
  const [draft, setDraft] = React.useState<string | null>(null)
  const commit = (text: string) => {
    const next = normalizeHex(text)
    if (next) onChange(next)
  }
  return (
    <span className="td-color-part" data-derived={derived ? '' : undefined}>
      <span className="td-color-swatch">
        <span className="td-color-swatch-fill" style={{ background: value }} />
        <input
          type="color"
          className="td-color-native"
          aria-label={label}
          disabled={disabled}
          value={hex ?? '#000000'}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
      <input
        className="td-color-hex"
        aria-label={`${label}, hex`}
        spellCheck={false}
        disabled={disabled}
        placeholder={placeholder}
        value={draft ?? (hex ? hex.slice(1) : '')}
        onFocus={(e) => {
          setDraft(hex ? hex.slice(1) : '')
          e.currentTarget.select()
        }}
        onChange={(e) => {
          setDraft(e.target.value)
          if (/^#?[0-9a-f]{6}$/i.test(e.target.value.trim())) commit(e.target.value)
        }}
        onBlur={() => {
          if (draft !== null) commit(draft)
          setDraft(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
    </span>
  )
}

interface ColorInputProps {
  /** A colour: `#rrggbb` edits; anything else (a `color-mix()`) shows as a swatch. */
  value: string
  onChange: (hex: string) => void
  /** The accessible name for both the picker and the hex field. */
  label: string
  placeholder?: string
  disabled?: boolean
  className?: string
}

/** A colour, picked or typed. */
export function ColorInput({ className, disabled, ...part }: ColorInputProps) {
  return (
    <div
      className={cn('td-color-input', className)}
      data-td-component="color-input"
      data-disabled={disabled ? '' : undefined}
    >
      <ColorPart {...part} disabled={disabled} />
    </div>
  )
}

type Mode = 'light' | 'dark'

interface ColorPairInputProps {
  /** What the pair is, e.g. "Background"; each half is named "<label>, light" and "<label>, dark". */
  label: string
  light: string
  dark: string
  onChange: (mode: Mode, hex: string) => void
  /** The dark value is worked out from the light one, not picked: drawn quieter. */
  darkDerived?: boolean
  placeholder?: string
  disabled?: boolean
  className?: string
}

/**
 * One colour in both modes, in one field: light on the left, dark on the
 * right, so a pair is edited side by side instead of behind a mode switch.
 */
export function ColorPairInput({
  label,
  light,
  dark,
  onChange,
  darkDerived,
  placeholder,
  disabled,
  className,
}: ColorPairInputProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('td-color-input td-color-pair', className)}
      data-td-component="color-input"
      data-disabled={disabled ? '' : undefined}
    >
      <ColorPart
        label={`${label}, light`}
        value={light}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(hex) => onChange('light', hex)}
      />
      <ColorPart
        label={`${label}, dark`}
        value={dark}
        placeholder={placeholder}
        disabled={disabled}
        derived={darkDerived}
        onChange={(hex) => onChange('dark', hex)}
      />
    </div>
  )
}
