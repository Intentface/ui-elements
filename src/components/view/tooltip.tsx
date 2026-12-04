import * as React from 'react'
import { cn } from '@/lib/utils'

interface TooltipProps {
  content: string
  children: React.ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
  /**
   * Where the bubble lines up with its target: centred, or flush with its
   * end, for a target at the right edge of what clips it.
   */
  align?: 'center' | 'end'
  className?: string
}

interface TargetProps {
  'aria-label'?: string
  'aria-describedby'?: string
}

/**
 * A short line over what it is about, shown to a pointer and to keyboard
 * focus. The bubble is drawn by CSS from an attribute, which assistive
 * technology does not read reliably, so the words are also given to it:
 * where the target is already named by them (an icon button whose
 * `aria-label` is the tooltip) nothing more is needed; otherwise they
 * describe the target, from an element only a screen reader meets.
 */
export function Tooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  className,
}: TooltipProps) {
  const id = React.useId()
  const target = React.isValidElement<TargetProps>(children) ? children : null
  const describes = target !== null && target.props['aria-label'] !== content
  return (
    <span
      className={cn('td-tooltip-wrapper', className)}
      data-tooltip={content}
      data-tooltip-side={side}
      data-tooltip-align={align === 'center' ? undefined : align}
    >
      {describes
        ? React.cloneElement(target, {
            'aria-describedby':
              [target.props['aria-describedby'], id].filter(Boolean).join(' '),
          })
        : children}
      {describes && (
        <span id={id} role="tooltip" className="sr-only">
          {content}
        </span>
      )}
    </span>
  )
}
