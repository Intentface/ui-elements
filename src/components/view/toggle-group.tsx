import * as React from 'react'
import { cn } from '@/lib/utils'
import { inked } from './ink'
import { slideIndicator } from './slide-indicator'

interface ToggleGroupProps {
  type?: 'single' | 'multiple'
  value?: string | string[]
  defaultValue?: string | string[]
  onValueChange?: (value: string | string[]) => void
  children: React.ReactNode
  className?: string
  /** What the choices are of: the group's name for a screen reader. */
  'aria-label'?: string
  'aria-labelledby'?: string
}

interface ToggleGroupItemProps
  extends Omit<React.ComponentProps<'button'>, 'value' | 'onClick'> {
  value: string
  children: React.ReactNode
}

/** Under the picked choice of a single-pick group: one face that slides. */
const trackPressed = slideIndicator({
  item: '.td-toggle',
  selected: 'aria-pressed',
  indicator: '.td-toggle-indicator',
})

const ToggleGroupContext = React.createContext<{
  selected: Set<string>
  toggle: (value: string) => void
}>({ selected: new Set(), toggle: () => {} })

export function ToggleGroup({
  type = 'single',
  value: controlledValue,
  defaultValue,
  onValueChange,
  children,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
}: ToggleGroupProps) {
  const [internalValue, setInternalValue] = React.useState<Set<string>>(() => {
    const init = controlledValue ?? defaultValue
    if (!init) return new Set()
    return new Set(Array.isArray(init) ? init : [init])
  })

  const isControlled = controlledValue !== undefined
  const selected = isControlled
    ? new Set(
        Array.isArray(controlledValue) ? controlledValue : [controlledValue],
      )
    : internalValue

  const toggle = React.useCallback(
    (val: string) => {
      let next: Set<string>
      if (type === 'single') {
        next = selected.has(val) ? new Set() : new Set([val])
      } else {
        next = new Set(selected)
        if (next.has(val)) next.delete(val)
        else next.add(val)
      }
      if (!isControlled) setInternalValue(next)
      const arr = Array.from(next)
      onValueChange?.(type === 'single' ? (arr[0] ?? '') : arr)
    },
    [type, selected, isControlled, onValueChange],
  )

  return (
    <ToggleGroupContext.Provider value={{ selected, toggle }}>
      <div
        ref={type === 'single' ? trackPressed : undefined}
        role="group"
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        className={cn('td-toggle-group', className)}
        data-slide={type === 'single' ? '' : undefined}
      >
        {type === 'single' && <span aria-hidden="true" className="td-toggle-indicator" />}
        {children}
      </div>
    </ToggleGroupContext.Provider>
  )
}

/** Extra button props (`title`, `aria-label` for an icon-only choice) pass through. */
export function ToggleGroupItem({
  value,
  children,
  disabled,
  className,
  ...props
}: ToggleGroupItemProps) {
  const { selected, toggle } = React.useContext(ToggleGroupContext)
  const pressed = selected.has(value)

  return (
    <button
      type="button"
      {...props}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => toggle(value)}
      className={cn('td-toggle', pressed && 'td-toggle-pressed', className)}
    >
      {inked(children)}
    </button>
  )
}
