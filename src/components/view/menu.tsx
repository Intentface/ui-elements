import { Menu as MenuPrimitive } from '@base-ui/react/menu'
import type * as React from 'react'
import { CaretRight, Check } from '@/components/icons'
import { cn } from '@/lib/utils'
import { ThemeHostProvider, useThemeHost, useThemeHostContext } from './theme-portal'

/**
 * A menu of actions under a trigger. Placement, dismissal, typeahead and
 * the keyboard are the headless primitive's; this is its look. The list is
 * drawn outside the layout, in the theme of the scope it was opened from.
 *
 *   <Menu>
 *     <MenuTrigger render={<Button variant="outline" />}>Actions</MenuTrigger>
 *     <MenuContent>
 *       <MenuItem icon={<Copy />} onClick={…}>Duplicate</MenuItem>
 *     </MenuContent>
 *   </Menu>
 */
export function Menu(props: React.ComponentProps<typeof MenuPrimitive.Root>) {
  const [setOrigin, host] = useThemeHost()
  return (
    <ThemeHostProvider value={{ setOrigin, host }}>
      <MenuPrimitive.Root {...props} />
    </ThemeHostProvider>
  )
}

export function MenuTrigger(props: React.ComponentProps<typeof MenuPrimitive.Trigger>) {
  const { setOrigin } = useThemeHostContext()
  return <MenuPrimitive.Trigger ref={setOrigin} data-td-component="menu-trigger" {...props} />
}

type PositionerProps = React.ComponentProps<typeof MenuPrimitive.Positioner>

export function MenuContent({
  className,
  children,
  side = 'bottom',
  align = 'start',
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Popup> &
  Pick<PositionerProps, 'side' | 'align' | 'sideOffset'>) {
  const { host } = useThemeHostContext()
  return (
    <MenuPrimitive.Portal container={host}>
      <MenuPrimitive.Positioner
        className="td-float-positioner"
        side={side}
        align={align}
        sideOffset={sideOffset}
      >
        <MenuPrimitive.Popup
          className={cn('td-float td-menu', className)}
          data-td-component="menu"
          {...props}
        >
          {children}
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  )
}

interface ItemExtras {
  /** Drawn before the label, in the muted ink. */
  icon?: React.ReactNode
  /** Drawn after the label: a shortcut, a count. */
  hint?: React.ReactNode
  /** Reads as a destructive action. */
  tone?: 'danger'
}

const ItemBody = ({ icon, hint, children }: ItemExtras & { children?: React.ReactNode }) => (
  <>
    {/* The label names the item; its icon repeats it for the eye. */}
    {icon && (
      <span className="td-menu-icon" aria-hidden="true">
        {icon}
      </span>
    )}
    <span className="td-menu-label">{children}</span>
    {hint && <span className="td-menu-hint">{hint}</span>}
  </>
)

export function MenuItem({
  className,
  icon,
  hint,
  tone,
  children,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Item> & ItemExtras) {
  return (
    <MenuPrimitive.Item className={cn('td-menu-item', className)} data-tone={tone} {...props}>
      <ItemBody icon={icon} hint={hint}>
        {children}
      </ItemBody>
    </MenuPrimitive.Item>
  )
}

/** An item that stays in the menu and holds a tick: several may be on. */
export function MenuCheckboxItem({
  className,
  icon,
  hint,
  children,
  closeOnClick = false,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.CheckboxItem> & ItemExtras) {
  return (
    <MenuPrimitive.CheckboxItem
      className={cn('td-menu-item', className)}
      closeOnClick={closeOnClick}
      {...props}
    >
      <ItemBody icon={icon} hint={hint}>
        {children}
      </ItemBody>
      <MenuPrimitive.CheckboxItemIndicator className="td-menu-check">
        <Check size={14} aria-hidden="true" />
      </MenuPrimitive.CheckboxItemIndicator>
    </MenuPrimitive.CheckboxItem>
  )
}

export const MenuRadioGroup = MenuPrimitive.RadioGroup

/** One of a `MenuRadioGroup`: picking it unpicks the others. */
export function MenuRadioItem({
  className,
  icon,
  hint,
  children,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.RadioItem> & ItemExtras) {
  return (
    <MenuPrimitive.RadioItem className={cn('td-menu-item', className)} {...props}>
      <ItemBody icon={icon} hint={hint}>
        {children}
      </ItemBody>
      <MenuPrimitive.RadioItemIndicator className="td-menu-check">
        <Check size={14} aria-hidden="true" />
      </MenuPrimitive.RadioItemIndicator>
    </MenuPrimitive.RadioItem>
  )
}

/** A run of items under a heading that names them. */
export function MenuGroup({
  label,
  children,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Group> & { label?: React.ReactNode }) {
  return (
    <MenuPrimitive.Group {...props}>
      {label && (
        <MenuPrimitive.GroupLabel className="td-menu-heading">{label}</MenuPrimitive.GroupLabel>
      )}
      {children}
    </MenuPrimitive.Group>
  )
}

export function MenuSeparator({ className }: { className?: string }) {
  return <div role="separator" className={cn('td-menu-separator', className)} />
}

/** A menu that opens from an item of another. Its content is a `MenuContent`. */
export const MenuSub = MenuPrimitive.SubmenuRoot

export function MenuSubTrigger({
  className,
  icon,
  children,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.SubmenuTrigger> & Pick<ItemExtras, 'icon'>) {
  return (
    <MenuPrimitive.SubmenuTrigger className={cn('td-menu-item', className)} {...props}>
      <ItemBody icon={icon} hint={<CaretRight size={12} aria-hidden="true" />}>
        {children}
      </ItemBody>
    </MenuPrimitive.SubmenuTrigger>
  )
}
