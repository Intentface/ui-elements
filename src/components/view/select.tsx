import * as React from 'react'
import { CaretDown } from '@/components/icons'
import { cn } from '@/lib/utils'

interface SelectProps {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  options: Array<{ value: string; label: string }>
  className?: string
  /** Its name when no label points at it. */
  'aria-label'?: string
  /** What a `Field` wires in: its label's target, its note, its error. */
  id?: string
  name?: string
  required?: boolean
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-invalid'?: React.AriaAttributes['aria-invalid']
}

export function Select({
  value: controlledValue,
  defaultValue = '',
  onValueChange,
  placeholder,
  disabled,
  options,
  className,
  ...field
}: SelectProps) {
  const [internalValue, setInternalValue] = React.useState(defaultValue)
  const isControlled = controlledValue !== undefined
  const value = isControlled ? controlledValue : internalValue

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value
    if (!isControlled) setInternalValue(next)
    onValueChange?.(next)
  }

  return (
    <span className="td-select-wrap">
      <select
        {...field}
        value={value}
        disabled={disabled}
        onChange={handleChange}
        className={cn('td-select', className)}
        data-td-component="select"
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <CaretDown size={14} aria-hidden="true" className="td-select-caret" />
    </span>
  )
}
