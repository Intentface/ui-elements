import * as React from 'react'
import { cn } from '@/lib/utils'

interface SwitchProps {
  checked?: boolean
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
  label?: string
  className?: string
}

export function Switch({
  checked: controlledChecked,
  defaultChecked = false,
  onChange,
  disabled,
  label,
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
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={handleToggle}
        className={cn('td-switch', checked && 'td-switch-checked')}
      >
        <span className="td-switch-thumb" />
      </button>
      {label && <span className="td-switch-text">{label}</span>}
    </label>
  )
}
