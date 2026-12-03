import * as React from 'react'
import { cn } from '@/lib/utils'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  // no extra props
}

export function Input({ className, ...props }: InputProps) {
  return (
    <input
      className={cn('td-input', className)}
      data-td-component="input"
      {...props}
    />
  )
}
