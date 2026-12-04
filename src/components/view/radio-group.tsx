import * as React from 'react'
import { cn } from '@/lib/utils'

interface RadioGroupProps {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  children: React.ReactNode
  className?: string
  /** What is being chosen: the group's name for a screen reader. */
  'aria-label'?: string
  /** What a `Field` wires in: its label, its note. */
  id?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
}

interface RadioGroupItemProps {
  value: string
  label?: string
  disabled?: boolean
  className?: string
}

const RADIO = '[role="radio"]'

/**
 * One tab stop for the group, as a set of native radios has: the picked
 * choice, or the first that can be picked while none is.
 */
function rove(group: HTMLElement) {
  const radios = [...group.querySelectorAll<HTMLButtonElement>(RADIO)]
  const open = radios.filter((radio) => !radio.disabled)
  const stop =
    open.find((radio) => radio.getAttribute('aria-checked') === 'true') ??
    open[0]
  for (const radio of radios) radio.tabIndex = radio === stop ? 0 : -1
}

/** The arrow keys move the pick along the group and wrap, Home and End jump. */
function onRadioKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
  const radios = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>(RADIO),
  ].filter((radio) => !radio.disabled)
  const current = radios.indexOf(document.activeElement as HTMLButtonElement)
  if (current === -1) return
  const last = radios.length - 1
  const next =
    event.key === 'ArrowDown' || event.key === 'ArrowRight'
      ? current === last
        ? 0
        : current + 1
      : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
        ? current === 0
          ? last
          : current - 1
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? last
            : -1
  if (next === -1) return
  event.preventDefault()
  radios[next]?.focus()
  radios[next]?.click()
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
  id,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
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
        // Run on every commit: which choice is the tab stop follows the pick
        // and which choices are disabled.
        ref={(group) => {
          if (group) rove(group)
        }}
        role="radiogroup"
        id={id}
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={cn('td-radio-group', className)}
        onKeyDown={onRadioKeyDown}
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
        type="button"
        role="radio"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => select(value)}
        className={cn('td-radio', checked && 'td-radio-checked')}
      >
        {checked && <span aria-hidden="true" className="td-radio-indicator" />}
      </button>
      {label && <span className="td-radio-text">{label}</span>}
    </label>
  )
}
