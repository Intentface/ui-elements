import * as React from 'react'

/**
 * The front page, then what the library draws: views a model composes, the
 * chat around them, and the interactive widgets an app is built from; then
 * how to give it to a model.
 */
export const Section = {
  Intro: 'intro',
  GenUi: 'genui',
  Chat: 'chat',
  App: 'app',
  Guide: 'guide',
} as const
export type Section = (typeof Section)[keyof typeof Section]

/** The pages of the Generative UI section. */
export const Tab = {
  Components: 'components',
  Sample: 'sample',
  Compose: 'compose',
} as const
export type Tab = (typeof Tab)[keyof typeof Tab]

/** The pages of the App UI section. */
export const AppTab = {
  Components: 'components',
  Screens: 'screens',
} as const
export type AppTab = (typeof AppTab)[keyof typeof AppTab]

/** Where the playground is: a section, and the page of it where it has pages. */
export interface Route {
  section: Section
  tab: Tab
  appTab: AppTab
}

/** Each section's place in the URL; the front page is the root. */
const SECTION_PATH: Record<Section, string> = {
  [Section.Intro]: '',
  [Section.GenUi]: 'generative-ui',
  [Section.Chat]: 'chat-ui',
  [Section.App]: 'app-ui',
  [Section.Guide]: 'how-to-use',
}
/** A section's first page has no segment of its own. */
const TAB_PATH: Record<Tab, string> = {
  [Tab.Components]: '',
  [Tab.Sample]: 'sample-view',
  [Tab.Compose]: 'compose',
}
const APP_TAB_PATH: Record<AppTab, string> = {
  [AppTab.Components]: '',
  [AppTab.Screens]: 'screens',
}

const keyOf = <K extends string>(paths: Record<K, string>, segment: string | undefined) =>
  (Object.keys(paths) as K[]).find((key) => paths[key] === (segment ?? ''))

/** The route a path names. A path that names nothing is the front page. */
export function parseRoute(pathname: string, base = '/'): Route {
  const within = pathname.startsWith(base) ? pathname.slice(base.length) : pathname
  const [first, second] = within.split('/').filter(Boolean)
  const section = keyOf(SECTION_PATH, first) ?? Section.Intro
  return {
    section,
    tab: (section === Section.GenUi && keyOf(TAB_PATH, second)) || Tab.Components,
    appTab: (section === Section.App && keyOf(APP_TAB_PATH, second)) || AppTab.Components,
  }
}

/** The path of a route, under `base`. */
export function routePath({ section, tab, appTab }: Route, base = '/'): string {
  const page =
    section === Section.GenUi ? TAB_PATH[tab] : section === Section.App ? APP_TAB_PATH[appTab] : ''
  return base + [SECTION_PATH[section], page].filter(Boolean).join('/')
}

const BASE = import.meta.env.BASE_URL
const CHANGE = 'pg:route'

/**
 * The route in the address bar, live, and a way to go to another. Going
 * somewhere is a history entry, so Back returns; the query and the hash (a
 * shared theme) are left as they are.
 */
export function useRoute() {
  const pathname = React.useSyncExternalStore(
    (onChange) => {
      window.addEventListener('popstate', onChange)
      window.addEventListener(CHANGE, onChange)
      return () => {
        window.removeEventListener('popstate', onChange)
        window.removeEventListener(CHANGE, onChange)
      }
    },
    () => window.location.pathname,
    () => BASE,
  )
  const route = React.useMemo(() => parseRoute(pathname, BASE), [pathname])
  const go = React.useCallback((next: Partial<Route>) => {
    const path = routePath({ ...parseRoute(window.location.pathname, BASE), ...next }, BASE)
    if (path === window.location.pathname) return
    window.history.pushState(null, '', path + window.location.search + window.location.hash)
    window.dispatchEvent(new Event(CHANGE))
  }, [])
  return [route, go] as const
}
