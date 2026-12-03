import * as React from 'react'
import { Check, Minus } from '@/components/icons'
import { cn } from '@/lib/utils'

interface CheckboxProps {
  checked?: boolean
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
  label?: string
  /** Some of what it stands for is ticked: a select-all over a partial selection. */
  indeterminate?: boolean
  /** Its name when there is no visible label, as in a table row. */
  'aria-label'?: string
  className?: string
}

export function Checkbox({
  checked: controlledChecked,
  defaultChecked = false,
  onChange,
  disabled,
  label,
  indeterminate = false,
  'aria-label': ariaLabel,
  className,
}: CheckboxProps) {
  const [internalChecked, setInternalChecked] = React.useState(defaultChecked)
  const isControlled = controlledChecked !== undefined
  const checked = isControlled ? controlledChecked : internalChecked

  // Set by the first press, so the tick is drawn only when the reader ticks
  // it; one that is ticked as the view opens is simply there.
  const [touched, setTouched] = React.useState(false)

  const handleChange = () => {
    if (disabled) return
    setTouched(true)
    const next = !checked
    if (!isControlled) setInternalChecked(next)
    onChange?.(next)
  }

  return (
    <label
      className={cn('td-checkbox-label', disabled && 'opacity-50', className)}
    >
      <button
        role="checkbox"
        aria-checked={indeterminate ? 'mixed' : checked}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={handleChange}
        className={cn('td-checkbox', (checked || indeterminate) && 'td-checkbox-checked')}
        data-touched={touched ? '' : undefined}
      >
        {indeterminate ? <Minus size={12} /> : checked && <Check size={12} />}
      </button>
      {label && <span className="td-checkbox-text">{label}</span>}
    </label>
  )
}
