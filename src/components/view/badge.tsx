import * as React from 'react'
import { cn } from '@/lib/utils'
import { inked } from './ink'

type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'success'
  | 'warning'
  | 'outline'

interface BadgeProps {
  variant?: BadgeVariant
  children: React.ReactNode
  className?: string
}

const variantStyles: Record<BadgeVariant, string> = {
  default: 'td-badge-default',
  secondary: 'td-badge-secondary',
  destructive: 'td-badge-destructive',
  success: 'td-badge-success',
  warning: 'td-badge-warning',
  outline: 'td-badge-outline',
}

export function Badge({
  variant = 'default',
  children,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn('td-badge', variantStyles[variant], className)}
      data-td-component="badge"
      data-td-variant={variant}
    >
      {inked(children)}
    </span>
  )
}
