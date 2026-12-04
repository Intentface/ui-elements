import { cn } from '@/lib/utils'

type SpinnerSize = 'sm' | 'default' | 'lg'

interface SpinnerProps {
  size?: SpinnerSize
  /** What is being waited for. Pass `''` where text beside it already says. */
  label?: string
  className?: string
}

const sizeStyles: Record<SpinnerSize, string> = {
  sm: 'size-4 border-[2px]',
  default: 'size-6 border-[2px]',
  lg: 'size-8 border-[3px]',
}

export function Spinner({
  size = 'default',
  label = 'Loading',
  className,
}: SpinnerProps) {
  return (
    <div
      className={cn('td-spinner', sizeStyles[size], className)}
      {...(label
        ? { role: 'status', 'aria-label': label }
        : { 'aria-hidden': true })}
    />
  )
}
