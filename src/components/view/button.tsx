import * as React from 'react'
import { cn } from '@/lib/utils'
import { inked } from './ink'

type ButtonVariant =
  | 'default'
  | 'outline'
  | 'secondary'
  | 'ghost'
  | 'destructive'
  | 'link'
type ButtonSize = 'sm' | 'default' | 'lg' | 'icon'

interface ButtonProps extends React.ComponentProps<'button'> {
  variant?: ButtonVariant
  size?: ButtonSize
}

const variantStyles: Record<ButtonVariant, string> = {
  default: 'td-btn-default',
  outline: 'td-btn-outline',
  secondary: 'td-btn-secondary',
  ghost: 'td-btn-ghost',
  destructive: 'td-btn-destructive',
  link: 'td-btn-link',
}

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'td-btn-sm',
  default: 'td-btn-md',
  lg: 'td-btn-lg',
  icon: 'td-btn-icon',
}

export function Button({
  variant = 'default',
  size = 'default',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'td-btn',
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      data-td-component="button"
      data-td-variant={variant}
      {...props}
    >
      {inked(children)}
    </button>
  )
}
