import { Nav as NavPrimitive, type NavGuide } from '@intentface/ui/nav'
import type { ComponentProps, ReactNode } from 'react'
import { CaretDown } from '@/components/icons'
import { cn } from '@/lib/utils'

export type { NavGuide }

/**
 * A sidebar's navigation: rows, and groups of rows that open and nest to any
 * depth. Arrow keys, typeahead and the open state are the headless
 * primitive's; this is its look. `guide` draws how a nested list hangs from
 * its parent: nothing, an indent, a rail, or a rail with branches (a file
 * tree).
 *
 * Rows are not links by themselves: compute `active` from your router and
 * pass the link through `render`, as in `render={<Link href="/inbox" />}`.
 */
const NavRoot = ({ className, ...props }: ComponentProps<typeof NavPrimitive.Root>) => (
  <NavPrimitive.Root
    render={<nav />}
    className={cn('td-nav', className)}
    data-td-component="nav"
    {...props}
  />
)

const NavList = ({ className, ...props }: ComponentProps<typeof NavPrimitive.List>) => (
  <NavPrimitive.List className={cn('td-nav-list', className)} {...props} />
)

interface RowExtras {
  /** Drawn before the label. */
  icon?: ReactNode
  /** Drawn at the row's end: an unread count, a shortcut. */
  count?: ReactNode
}

const RowBody = ({ icon, count, children }: RowExtras & { children?: ReactNode }) => (
  <>
    {icon && <NavPrimitive.Icon className="td-nav-icon">{icon}</NavPrimitive.Icon>}
    <NavPrimitive.Label className="td-nav-label">{children}</NavPrimitive.Label>
    {count !== undefined && <span className="td-nav-count">{count}</span>}
  </>
)

function NavItem({
  className,
  icon,
  count,
  children,
  ...props
}: ComponentProps<typeof NavPrimitive.Item> & RowExtras) {
  return (
    <NavPrimitive.Item className={cn('td-nav-row', className)} {...props}>
      <RowBody icon={icon} count={count}>
        {children}
      </RowBody>
    </NavPrimitive.Item>
  )
}

const NavGroup = ({ className, ...props }: ComponentProps<typeof NavPrimitive.Group>) => (
  <NavPrimitive.Group className={cn('td-nav-group', className)} {...props} />
)

/** A group's heading row: press it to open or close the list under it. */
function NavTrigger({
  className,
  icon,
  count,
  children,
  ...props
}: ComponentProps<typeof NavPrimitive.Trigger> & RowExtras) {
  return (
    <NavPrimitive.Trigger className={cn('td-nav-row', className)} {...props}>
      <RowBody icon={icon} count={count}>
        {children}
      </RowBody>
      <CaretDown size={12} className="td-nav-caret" aria-hidden="true" />
    </NavPrimitive.Trigger>
  )
}

/** A quiet heading over a run of rows that does not open or close. */
const NavSection = ({ className, ...props }: ComponentProps<'div'>) => (
  <div className={cn('td-nav-section', className)} {...props} />
)

export const Nav = Object.assign(NavRoot, {
  List: NavList,
  Item: NavItem,
  Group: NavGroup,
  Trigger: NavTrigger,
  Section: NavSection,
  Action: NavPrimitive.Action,
})

/* ── A tree from data: folders and files, or any outline ── */

export interface NavNode {
  id: string
  label: string
  icon?: ReactNode
  count?: ReactNode
  /** With children the node is a folder that opens. */
  children?: NavNode[]
}

function NavBranch({
  nodes,
  value,
  onValueChange,
  top,
}: {
  nodes: readonly NavNode[]
  value?: string | null
  onValueChange?: (id: string) => void
  top?: boolean
}) {
  return (
    // The top list has nothing to hang from, so it draws no guide.
    <NavList guide={top ? 'none' : undefined}>
      {nodes.map((node) =>
        node.children ? (
          <NavGroup key={node.id} value={node.id}>
            <NavTrigger icon={node.icon} count={node.count}>
              {node.label}
            </NavTrigger>
            <NavBranch nodes={node.children} value={value} onValueChange={onValueChange} />
          </NavGroup>
        ) : (
          <NavItem
            key={node.id}
            value={node.id}
            icon={node.icon}
            count={node.count}
            active={node.id === value}
            onClick={() => onValueChange?.(node.id)}
          >
            {node.label}
          </NavItem>
        ),
      )}
    </NavList>
  )
}

/**
 * A file list: a tree of folders and files drawn from data, with one file
 * open. Folders open and close on their own; `value` is the open file.
 */
export function NavTree({
  nodes,
  value,
  onValueChange,
  guide = 'branches',
  ...props
}: Omit<ComponentProps<typeof NavRoot>, 'children'> & {
  nodes: readonly NavNode[]
  value?: string | null
  onValueChange?: (id: string) => void
}) {
  return (
    <NavRoot guide={guide} {...props}>
      <NavBranch nodes={nodes} value={value} onValueChange={onValueChange} top />
    </NavRoot>
  )
}
