import * as React from 'react'
import { cn } from '@/lib/utils'

interface KbdProps {
  children: React.ReactNode
  className?: string
}

export function Kbd({ children, className }: KbdProps) {
  return <kbd className={cn('td-kbd', className)}>{children}</kbd>
}
