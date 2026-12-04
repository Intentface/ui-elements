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
  /** What a `Field` wires in: its label's target, its note, its error. */
  id?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-invalid'?: React.AriaAttributes['aria-invalid']
  required?: boolean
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
  id,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  required,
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
        // Never a form's submit button, which is what a bare button is.
        type="button"
        role="checkbox"
        id={id}
        aria-checked={indeterminate ? 'mixed' : checked}
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={handleChange}
        className={cn('td-checkbox', (checked || indeterminate) && 'td-checkbox-checked')}
        data-touched={touched ? '' : undefined}
      >
        {indeterminate ? (
          <Minus size={12} aria-hidden="true" />
        ) : (
          checked && <Check size={12} aria-hidden="true" />
        )}
      </button>
      {label && <span className="td-checkbox-text">{label}</span>}
    </label>
  )
}
