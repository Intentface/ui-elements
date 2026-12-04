import * as React from 'react'
import { cn } from '@/lib/utils'

type AlertVariant = 'default' | 'destructive' | 'success' | 'warning'

interface AlertProps {
  variant?: AlertVariant
  children: React.ReactNode
  className?: string
  /**
   * How it is announced. `alert` (the default) interrupts, for something that
   * just went wrong; `status` waits its turn, for news that can; `note` is
   * not announced at all, for a notice that is part of the page as it opens.
   */
  role?: 'alert' | 'status' | 'note'
}

export function Alert({
  variant = 'default',
  children,
  className,
  role = 'alert',
}: AlertProps) {
  return (
    <div
      role={role}
      className={cn(
        'td-alert',
        variant === 'destructive' && 'td-alert-destructive',
        variant === 'success' && 'td-alert-success',
        variant === 'warning' && 'td-alert-warning',
        className,
      )}
      data-td-component="alert"
      data-td-variant={variant}
    >
      {children}
    </div>
  )
}

export function AlertTitle({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'font-[family-name:var(--td-heading-font)] font-semibold text-[length:var(--td-body,1rem)] m-0',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function AlertDescription({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'font-[family-name:var(--td-body-font)] text-[length:var(--td-small,0.8rem)] leading-relaxed mt-1',
        className,
      )}
    >
      {children}
    </div>
  )
}
