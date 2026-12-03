import { Popover as PopoverPrimitive } from '@base-ui/react/popover'
import type * as React from 'react'
import { cn } from '@/lib/utils'
import { ThemeHostProvider, useThemeHost, useThemeHostContext } from './theme-portal'

/**
 * A panel that opens beside its trigger and holds anything: a short form, a
 * list of people, a note. It closes on an outside press and on Escape, keeps
 * clear of the window's edges, and returns focus to the trigger. The panel
 * is drawn outside the layout, in the theme of the scope it was opened from.
 */
export function Popover(props: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  const [setOrigin, host] = useThemeHost()
  return (
    <ThemeHostProvider value={{ setOrigin, host }}>
      <PopoverPrimitive.Root {...props} />
    </ThemeHostProvider>
  )
}

export function PopoverTrigger(props: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  const { setOrigin } = useThemeHostContext()
  return <PopoverPrimitive.Trigger ref={setOrigin} {...props} />
}

type PositionerProps = React.ComponentProps<typeof PopoverPrimitive.Positioner>

export function PopoverContent({
  className,
  children,
  side = 'bottom',
  align = 'start',
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Popup> &
  Pick<PositionerProps, 'side' | 'align' | 'sideOffset'>) {
  const { host } = useThemeHostContext()
  return (
    <PopoverPrimitive.Portal container={host}>
      <PopoverPrimitive.Positioner
        className="td-float-positioner"
        side={side}
        align={align}
        sideOffset={sideOffset}
      >
        <PopoverPrimitive.Popup
          className={cn('td-float td-popover-content', className)}
          data-td-component="popover"
          {...props}
        >
          {children}
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  )
}

export const PopoverTitle = (props: React.ComponentProps<typeof PopoverPrimitive.Title>) => (
  <PopoverPrimitive.Title {...props} className={cn('td-popover-title', props.className)} />
)

export const PopoverClose = PopoverPrimitive.Close
