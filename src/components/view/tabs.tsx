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
  /** What the tabs switch between: the list's name for a screen reader. */
  'aria-label'?: string
  'aria-labelledby'?: string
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
  /** A tab's id and its panel's are made from it and the tab's value. */
  id: string
}>({ active: '', setActive: () => {}, switched: false, id: '' })

/** An id may not hold a space, and a tab's value may be anything. */
const part = (value: string) => value.replace(/[^\w-]/g, (c) => `_${c.charCodeAt(0)}`)
const tabId = (id: string, value: string) => `${id}-tab-${part(value)}`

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
  const id = React.useId()

  const setActive = React.useCallback(
    (val: string) => {
      if (!isControlled) setInternalValue(val)
      setSwitched(true)
      onValueChange?.(val)
    },
    [isControlled, onValueChange],
  )

  return (
    <TabsContext.Provider value={{ active, setActive, switched, id }}>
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

export function TabsList({
  children,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
}: TabsListProps) {
  return (
    <div
      ref={trackSelectedTab}
      role="tablist"
      aria-label={ariaLabel}
      aria-labelledby={labelledBy}
      className={cn('td-tabs-list', className)}
      onKeyDown={onTabKeyDown}
    >
      <span aria-hidden="true" className="td-tabs-indicator" />
      {children}
    </div>
  )
}

export function TabsTrigger({ value, children, className }: TabsTriggerProps) {
  const { active, setActive, id } = React.useContext(TabsContext)
  const isActive = active === value

  return (
    <button
      type="button"
      role="tab"
      id={tabId(id, value)}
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
  const { active, switched, id } = React.useContext(TabsContext)
  if (active !== value) return null

  return (
    <div
      role="tabpanel"
      // Named by its tab, and a stop of its own: Tab from the list lands on
      // the panel even when nothing in it takes focus.
      aria-labelledby={tabId(id, value)}
      tabIndex={0}
      className={cn('td-tabs-content', className)}
      data-switched={switched || undefined}
    >
      {children}
    </div>
  )
}
