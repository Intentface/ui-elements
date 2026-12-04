import { describe, expect, it } from 'vitest'
import { AppTab, parseRoute, routePath, Section, Tab } from '../lib/route'

describe('the playground routes', () => {
  it('round-trip every section and page through its path', () => {
    for (const section of Object.values(Section)) {
      for (const tab of Object.values(Tab)) {
        for (const appTab of Object.values(AppTab)) {
          const route = parseRoute(routePath({ section, tab, appTab }))
          expect(route.section).toBe(section)
          if (section === Section.GenUi) expect(route.tab).toBe(tab)
          if (section === Section.App) expect(route.appTab).toBe(appTab)
        }
      }
    }
  })

  it('name each place plainly', () => {
    const at = { tab: Tab.Components, appTab: AppTab.Components }
    expect(routePath({ ...at, section: Section.Intro })).toBe('/')
    expect(routePath({ ...at, section: Section.Guide })).toBe('/how-to-use')
    expect(routePath({ ...at, section: Section.GenUi, tab: Tab.Sample })).toBe(
      '/generative-ui/sample-view',
    )
    expect(routePath({ ...at, section: Section.App, appTab: AppTab.Screens })).toBe('/app-ui/screens')
  })

  it('read a path that names nothing as the front page, and work under a base', () => {
    expect(parseRoute('/nowhere').section).toBe(Section.Intro)
    expect(parseRoute('/docs/chat-ui', '/docs/').section).toBe(Section.Chat)
    expect(routePath(parseRoute('/docs/app-ui/screens', '/docs/'), '/docs/')).toBe('/docs/app-ui/screens')
  })
})
