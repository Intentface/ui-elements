import { cn } from '@/lib/utils'

type SpinnerSize = 'sm' | 'default' | 'lg'

interface SpinnerProps {
  size?: SpinnerSize
  className?: string
}

const sizeStyles: Record<SpinnerSize, string> = {
  sm: 'size-4 border-[2px]',
  default: 'size-6 border-[2px]',
  lg: 'size-8 border-[3px]',
}

export function Spinner({ size = 'default', className }: SpinnerProps) {
  return <div className={cn('td-spinner', sizeStyles[size], className)} />
}
