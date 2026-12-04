import * as React from 'react'
import { cn } from '@/lib/utils'

interface SwitchProps {
  checked?: boolean
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
  label?: string
  /** Its name when there is no visible label. */
  'aria-label'?: string
  /** What a `Field` wires in: its label's target, its note. */
  id?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  className?: string
}

export function Switch({
  checked: controlledChecked,
  defaultChecked = false,
  onChange,
  disabled,
  label,
  'aria-label': ariaLabel,
  id,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  className,
}: SwitchProps) {
  const [internalChecked, setInternalChecked] = React.useState(defaultChecked)
  const isControlled = controlledChecked !== undefined
  const checked = isControlled ? controlledChecked : internalChecked

  const handleToggle = () => {
    if (disabled) return
    const next = !checked
    if (!isControlled) setInternalChecked(next)
    onChange?.(next)
  }

  return (
    <label
      className={cn('td-switch-label', disabled && 'opacity-50', className)}
    >
      <button
        // Never a form's submit button, which is what a bare button is.
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={handleToggle}
        className={cn('td-switch', checked && 'td-switch-checked')}
      >
        <span aria-hidden="true" className="td-switch-thumb" />
      </button>
      {label && <span className="td-switch-text">{label}</span>}
    </label>
  )
}
