import * as React from 'react'
import { cn } from '@/lib/utils'

interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  // no extra props
}

export function Textarea({ className, ...props }: TextareaProps) {
  return (
    <textarea
      className={cn('td-textarea', className)}
      data-td-component="textarea"
      {...props}
    />
  )
}
