import * as React from 'react'
import { cn } from '@/lib/utils'
import { inked } from './ink'

interface ToggleProps
  extends Omit<
    React.ComponentProps<'button'>,
    'onClick' | 'aria-pressed' | 'children'
  > {
  pressed?: boolean
  defaultPressed?: boolean
  onPressedChange?: (pressed: boolean) => void
  children: React.ReactNode
}

export function Toggle({
  pressed: controlledPressed,
  defaultPressed = false,
  onPressedChange,
  disabled,
  children,
  className,
  ...props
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
      type="button"
      {...props}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={handleClick}
      className={cn('td-toggle', pressed && 'td-toggle-pressed', className)}
    >
      {inked(children)}
    </button>
  )
}
