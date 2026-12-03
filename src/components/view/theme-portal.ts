import * as React from 'react'

/**
 * Where a floating surface (a menu, a combobox list, a popover) is drawn.
 *
 * It has to leave the layout to escape clipping, and it has to keep the
 * theme of the scope it was opened from: a menu opened in a dark preview is
 * dark. So each theme scope gets one host element on the body that mirrors
 * the scope's attributes and inline tokens, and floating surfaces portal
 * into it. With no scope above (the tokens are on the document), there is no
 * host and the surface portals to the body as usual.
 */
const SCOPE = '[data-td-scope], [data-pg-scope]'

interface Host {
  element: HTMLElement
  users: number
  observer: MutationObserver
}

const hosts = new WeakMap<Element, Host>()

function mirror(scope: HTMLElement, element: HTMLElement) {
  for (const name of element.getAttributeNames()) {
    if (name.startsWith('data-')) element.removeAttribute(name)
  }
  for (const attribute of scope.attributes) {
    if (attribute.name.startsWith('data-')) element.setAttribute(attribute.name, attribute.value)
  }
  element.style.cssText = scope.style.cssText
  element.setAttribute('data-td-portal', '')
}

function acquire(scope: HTMLElement): HTMLElement {
  const existing = hosts.get(scope)
  if (existing) {
    existing.users += 1
    return existing.element
  }
  const element = document.createElement('div')
  mirror(scope, element)
  const observer = new MutationObserver(() => mirror(scope, element))
  observer.observe(scope, { attributes: true })
  document.body.appendChild(element)
  hosts.set(scope, { element, users: 1, observer })
  return element
}

function release(scope: HTMLElement) {
  const host = hosts.get(scope)
  if (!host) return
  host.users -= 1
  if (host.users > 0) return
  host.observer.disconnect()
  host.element.remove()
  hosts.delete(scope)
}

/**
 * `[setOrigin, host]`: give `setOrigin` to an element inside the scope (the
 * trigger), and portal into `host`. `host` is undefined until the origin is
 * mounted, and when there is no scope above it.
 */
export function useThemeHost(): [(element: Element | null) => void, HTMLElement | undefined] {
  const [origin, setOrigin] = React.useState<Element | null>(null)
  const [host, setHost] = React.useState<HTMLElement>()
  // A DOM node outside React's tree is created and removed with the origin.
  React.useEffect(() => {
    const scope = origin?.closest<HTMLElement>(SCOPE)
    if (!scope) return
    setHost(acquire(scope))
    return () => {
      release(scope)
      setHost(undefined)
    }
  }, [origin])
  return [setOrigin, host]
}

const ThemeHostContext = React.createContext<{
  setOrigin: (element: Element | null) => void
  host: HTMLElement | undefined
} | null>(null)

export const ThemeHostProvider = ThemeHostContext.Provider

/** The host of the floating widget this part belongs to. */
export function useThemeHostContext() {
  const context = React.useContext(ThemeHostContext)
  if (!context) throw new Error('This part must be inside its root (Menu, Popover or Combobox).')
  return context
}
