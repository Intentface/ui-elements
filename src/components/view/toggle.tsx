import * as React from 'react'
import { cn } from '@/lib/utils'
import { inked } from './ink'

interface ToggleProps {
  pressed?: boolean
  defaultPressed?: boolean
  onPressedChange?: (pressed: boolean) => void
  disabled?: boolean
  children: React.ReactNode
  className?: string
}

export function Toggle({
  pressed: controlledPressed,
  defaultPressed = false,
  onPressedChange,
  disabled,
  children,
  className,
}: ToggleProps) {
  const [internalPressed, setInternalPressed] = React.useState(defaultPressed)
  const isControlled = controlledPressed !== undefined
  const pressed = isControlled ? controlledPressed : internalPressed

  const handleClick = () => {
    if (disabled) return
    const next = !pressed
    if (!isControlled) setInternalPressed(next)
    onPressedChange?.(next)
  }

  return (
    <button
      aria-pressed={pressed}
      disabled={disabled}
      onClick={handleClick}
      className={cn('td-toggle', pressed && 'td-toggle-pressed', className)}
    >
      {inked(children)}
    </button>
  )
}
