import * as React from 'react'
import { cn } from '@/lib/utils'

interface RadioGroupProps {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  children: React.ReactNode
  className?: string
}

interface RadioGroupItemProps {
  value: string
  label?: string
  disabled?: boolean
  className?: string
}

const RadioGroupContext = React.createContext<{
  selected: string
  select: (value: string) => void
}>({ selected: '', select: () => {} })

export function RadioGroup({
  value: controlledValue,
  defaultValue = '',
  onValueChange,
  children,
  className,
}: RadioGroupProps) {
  const [internalValue, setInternalValue] = React.useState(defaultValue)
  const isControlled = controlledValue !== undefined
  const selected = isControlled ? controlledValue : internalValue

  // Set by the first pick, so the dot pops in only when the reader picks.
  const [touched, setTouched] = React.useState(false)

  const select = React.useCallback(
    (val: string) => {
      setTouched(true)
      if (!isControlled) setInternalValue(val)
      onValueChange?.(val)
    },
    [isControlled, onValueChange],
  )

  return (
    <RadioGroupContext.Provider value={{ selected, select }}>
      <div
        role="radiogroup"
        className={cn('td-radio-group', className)}
        data-touched={touched ? '' : undefined}
      >
        {children}
      </div>
    </RadioGroupContext.Provider>
  )
}

export function RadioGroupItem({
  value,
  label,
  disabled,
  className,
}: RadioGroupItemProps) {
  const { selected, select } = React.useContext(RadioGroupContext)
  const checked = selected === value

  return (
    <label
      className={cn('td-radio-label', disabled && 'opacity-50', className)}
    >
      <button
        role="radio"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => select(value)}
        className={cn('td-radio', checked && 'td-radio-checked')}
      >
        {checked && <span className="td-radio-indicator" />}
      </button>
      {label && <span className="td-radio-text">{label}</span>}
    </label>
  )
}
