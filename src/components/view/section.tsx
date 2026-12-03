import * as React from 'react'
import { cn } from '@/lib/utils'
import { tdHook } from '@shared/lib/hook-registry'

interface SectionProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode
  variant?: string | null
  className?: string
}

/**
 * Section wrapper with themed padding and background.
 * Uses .td-section for styling via CSS variables.
 * Accepts any HTML attributes (e.g. `data-*`) for layout-variant styling.
 */
export function Section({
  children,
  variant,
  className,
  ...rest
}: SectionProps) {
  return (
    <section
      {...rest}
      className={cn('td-section', className)}
      data-variant={variant}
      data-td-hook={tdHook('section')}
    >
      {children}
    </section>
  )
}
