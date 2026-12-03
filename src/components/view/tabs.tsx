import * as React from 'react'
import { cn } from '@/lib/utils'
import { slideIndicator } from './slide-indicator'

interface TabsProps {
  defaultValue?: string
  value?: string
  onValueChange?: (value: string) => void
  children: React.ReactNode
  className?: string
}

interface TabsListProps {
  children: React.ReactNode
  className?: string
}

interface TabsTriggerProps {
  value: string
  children: React.ReactNode
  className?: string
}

interface TabsContentProps {
  value: string
  children: React.ReactNode
  className?: string
}

const TabsContext = React.createContext<{
  active: string
  setActive: (value: string) => void
  /** The reader has picked a tab: panels shown from here on fade in. */
  switched: boolean
}>({ active: '', setActive: () => {}, switched: false })

export function Tabs({
  defaultValue = '',
  value: controlledValue,
  onValueChange,
  children,
  className,
}: TabsProps) {
  const [internalValue, setInternalValue] = React.useState(defaultValue)
  const [switched, setSwitched] = React.useState(false)
  const isControlled = controlledValue !== undefined
  const active = isControlled ? controlledValue : internalValue

  const setActive = React.useCallback(
    (val: string) => {
      if (!isControlled) setInternalValue(val)
      setSwitched(true)
      onValueChange?.(val)
    },
    [isControlled, onValueChange],
  )

  return (
    <TabsContext.Provider value={{ active, setActive, switched }}>
      <div className={cn('td-tabs', className)}>{children}</div>
    </TabsContext.Provider>
  )
}

const TAB = '[role="tab"]'

/** The indicator follows the selected tab, and the list keeps one tab stop. */
const trackSelectedTab = slideIndicator({
  item: TAB,
  selected: 'aria-selected',
  indicator: '.td-tabs-indicator',
  roving: true,
})

/** Arrow keys move between tabs, Home and End jump to the ends. */
function onTabKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
  const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>(TAB)]
  const current = tabs.indexOf(document.activeElement as HTMLElement)
  if (current === -1) return
  const next =
    event.key === 'ArrowRight'
      ? (current + 1) % tabs.length
      : event.key === 'ArrowLeft'
        ? (current - 1 + tabs.length) % tabs.length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? tabs.length - 1
            : -1
  if (next === -1) return
  event.preventDefault()
  tabs[next]?.focus()
  tabs[next]?.click()
}

export function TabsList({ children, className }: TabsListProps) {
  return (
    <div
      ref={trackSelectedTab}
      role="tablist"
      className={cn('td-tabs-list', className)}
      onKeyDown={onTabKeyDown}
    >
      <span aria-hidden="true" className="td-tabs-indicator" />
      {children}
    </div>
  )
}

export function TabsTrigger({ value, children, className }: TabsTriggerProps) {
  const { active, setActive } = React.useContext(TabsContext)
  const isActive = active === value

  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      tabIndex={isActive ? 0 : -1}
      onClick={() => setActive(value)}
      className={cn(
        'td-tabs-trigger',
        isActive && 'td-tabs-trigger-active',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function TabsContent({ value, children, className }: TabsContentProps) {
  const { active, switched } = React.useContext(TabsContext)
  if (active !== value) return null

  return (
    <div
      role="tabpanel"
      className={cn('td-tabs-content', className)}
      data-switched={switched || undefined}
    >
      {children}
    </div>
  )
}
