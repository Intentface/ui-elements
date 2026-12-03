import * as React from 'react'
import { cn } from '@/lib/utils'

interface BreadcrumbProps {
  children: React.ReactNode
  className?: string
}

interface BreadcrumbItemProps {
  children: React.ReactNode
  active?: boolean
  className?: string
}

interface BreadcrumbSeparatorProps {
  children?: React.ReactNode
  className?: string
}

export function Breadcrumb({ children, className }: BreadcrumbProps) {
  return (
    <nav aria-label="breadcrumb" className={cn('td-breadcrumb', className)}>
      <ol className="td-breadcrumb-list">{children}</ol>
    </nav>
  )
}

export function BreadcrumbItem({
  children,
  active,
  className,
}: BreadcrumbItemProps) {
  return (
    <li
      className={cn(
        'td-breadcrumb-item',
        active && 'td-breadcrumb-item-active',
        className,
      )}
    >
      {children}
    </li>
  )
}

export function BreadcrumbSeparator({
  children,
  className,
}: BreadcrumbSeparatorProps) {
  return (
    <li aria-hidden className={cn('td-breadcrumb-sep', className)}>
      {children ?? '/'}
    </li>
  )
}
