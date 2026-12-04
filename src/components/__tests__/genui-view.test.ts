// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tree } from '@intentface/ui/generative'
import { genUiCatalog } from '@shared/lib/genui/catalog'
import { shownUiSpec } from '@shared/lib/genui/show-ui'
import { metricDelta, RENDERERS } from '@/components/genui/components'
import { compareCells, groupRows } from '@/components/genui/data-table'
import { eventWhen, linkHost } from '@/components/genui/objects'
import { initials, mailtoHref } from '@/components/genui/previews'
import { forgetShapes } from '@/components/genui/ghost'
import { GenUiView } from '@/components/genui/genui-view'
import { SAMPLE_ELEMENTS, SAMPLES } from '@/components/genui/sample-view'

/**
 * Every element the samples are composed from, in one tree: what the render
 * tests read. Over the tool's element limit, which only validation applies.
 */
const nested = new Set(Object.values(SAMPLE_ELEMENTS).flatMap((el) => el.children ?? []))
const EVERYTHING = {
  root: 'all',
  elements: {
    ...SAMPLE_ELEMENTS,
    all: {
      type: 'Stack',
      props: {},
      children: Object.keys(SAMPLE_ELEMENTS).filter((id) => !nested.has(id)),
    },
  },
}
import DASHBOARD_VIEW from './fixtures/dashboard.view.json'

const captured = vi.fn()
;(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  // recharts' ResponsiveContainer measures; jsdom has no ResizeObserver.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

async function render(
  spec: unknown,
  data: Record<string, unknown> | undefined,
) {
  await act(async () => {
    root.render(
      React.createElement(GenUiView, { spec, data, onNodeError: captured }),
    )
  })
}

async function renderProps(props: React.ComponentProps<typeof GenUiView>) {
  await act(async () => {
    root.render(React.createElement(GenUiView, props))
  })
}

const text = () => container.textContent ?? ''

function click(el: Element | null | undefined) {
  if (!el) throw new Error('nothing to click')
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

describe('GenUiView', () => {
  it.each(SAMPLES.map((sample) => [sample.title, sample] as const))(
    'the %s sample is valid against the catalog',
    async (_, sample) => {
      const result = await tree.validate(sample.spec, genUiCatalog)
      expect(tree.formatIssues(result.issues ?? [])).toBe('')
    },
  )

  it('draws every element the samples are made of in the workspace scope', async () => {
    await render(EVERYTHING, {})
    const scope = container.querySelector('.genui-scope')
    expect(scope).not.toBeNull()
    for (const expected of [
      'Quarterly pipeline', // Heading
      'Open deals', // Metric
      '€1.28M', // compact format + prefix
      '31%', // percent
      'Pipeline', // Card title
      'Negotiation', // DataTable cell (first tab)
      'Forecast updated', // Callout
      'In review', // Badge
      'Sales team', // KeyValue
      'Quarter target', // Progress
      'How this is counted', // Disclosure (closed)
      'Assign owners', // List
      'against last quarter', // Metric note
      'Early', // DataTable group heading
      'Proposal reviews', // Timeline
      'Pipeline review moved to Thursday', // EmailPreview subject
      'Head of Sales', // SocialPost byline
      '#sales', // ChatMessage channel
      'The second reader caught', // Quote
      'Lock the forecast', // Checklist
      'Recommended', // Comparison
      'Account lead, Northwind', // Profile subtitle
      'Proposal review playbook', // LinkCard
      'Room 4', // CalendarEvent
      'Weekly new deals', // Heading
      '2 pts', // Metric delta given as text, shown as written
    ]) {
      expect(text()).toContain(expected)
    }
    expect(
      container.querySelector('[data-td-component="stat-card"]'),
    ).not.toBeNull()
    expect(container.querySelector('[role="progressbar"]')).not.toBeNull()
    expect(
      container.querySelector('hr, .td-separator-horizontal'),
    ).not.toBeNull()
    // A closed disclosure keeps its body mounted (its height animates) but
    // inert: out of the tab order, the accessibility tree and find-in-page.
    const trigger = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('How this is counted'),
    )
    const panel = container.querySelector(
      '.td-disclosure .td-collapsible-panel',
    )
    expect(panel?.textContent).toContain('A deal counts once')
    expect(panel?.hasAttribute('inert')).toBe(true)
    expect(trigger?.getAttribute('aria-expanded')).toBe('false')
    click(trigger)
    expect(panel?.hasAttribute('inert')).toBe(false)
    expect(trigger?.getAttribute('aria-expanded')).toBe('true')
  })

  it('opens on the first tab, and on a tab that arrives later once picked', async () => {
    const tabs = (ids: string[]) => ({
      root: 't',
      elements: {
        t: { type: 'Tabs', props: {}, children: ids },
        ...Object.fromEntries(
          ids.map((id) => [
            id,
            {
              type: 'Tab',
              props: { label: `Tab ${id}` },
              children: [`${id}h`],
            },
          ]),
        ),
        ...Object.fromEntries(
          ids.map((id) => [
            `${id}h`,
            { type: 'Heading', props: { text: `Body ${id}` } },
          ]),
        ),
      },
    })
    const selected = () =>
      container.querySelector('[role="tab"][aria-selected="true"]')?.textContent

    await render(tabs(['a']), {})
    expect(selected()).toBe('Tab a')
    // A second tab arriving (a view still being written) leaves the first open.
    await render(tabs(['a', 'b']), {})
    expect(selected()).toBe('Tab a')
    click(
      [...container.querySelectorAll('[role="tab"]')].find(
        (t) => t.textContent === 'Tab b',
      ),
    )
    expect(selected()).toBe('Tab b')
    expect(text()).toContain('Body b')
    // The picked tab going away falls back to the first, not to nothing.
    await render(tabs(['a']), {})
    expect(selected()).toBe('Tab a')
    expect(text()).toContain('Body a')
  })

  it('keeps the tab indicator under the selected tab', async () => {
    await render(EVERYTHING, {})
    const indicator = container.querySelector<HTMLElement>('.td-tabs-indicator')
    expect(indicator).not.toBeNull()
    // jsdom lays nothing out, so the offsets are 0: the point is that they
    // are written at all, and that only one tab is in the tab order.
    expect(indicator?.style.getPropertyValue('--td-tab-width')).toBe('0px')
    expect(
      container.querySelectorAll('[role="tab"][tabindex="0"]'),
    ).toHaveLength(1)
  })

  it("shows a post's length only near its platform limit", async () => {
    const post = (length: number) => ({
      root: 'p',
      elements: {
        p: {
          type: 'SocialPost',
          props: {
            platform: 'x',
            author: 'Sam Rivera',
            text: 'a'.repeat(length),
          },
        },
      },
    })
    await render(post(223), {})
    expect(container.querySelector('.td-post-count')).toBeNull()
    await render(post(224), {})
    expect(text()).toContain('224 / 280')
  })

  it('names each draft action, which is an icon', async () => {
    await render(EVERYTHING, {})
    const actions = [...container.querySelectorAll('.td-action')]
    expect(actions.length).toBeGreaterThan(0)
    for (const action of actions) {
      expect(action.getAttribute('aria-label')).toBeTruthy()
      expect(action.textContent).toBe('')
      expect(action.parentElement?.getAttribute('data-tooltip')).toBe(
        action.getAttribute('aria-label'),
      )
    }
  })

  it('marks a post over its platform limit', async () => {
    const post = (length: number) => ({
      root: 'p',
      elements: {
        p: {
          type: 'SocialPost',
          props: {
            platform: 'x',
            author: 'Sam Rivera',
            text: 'a'.repeat(length),
          },
        },
      },
    })
    await render(post(280), {})
    expect(text()).toContain('280 / 280')
    expect(container.querySelector('.td-post-count[data-over]')).toBeNull()
    await render(post(281), {})
    expect(container.querySelector('.td-post-count[data-over]')).not.toBeNull()
  })

  it('folds a long LinkedIn post behind "more"', async () => {
    const post = (postText: string) => ({
      root: 'p',
      elements: {
        p: {
          type: 'SocialPost',
          props: { platform: 'linkedin', author: 'Sam Rivera', text: postText },
        },
      },
    })
    await render(post('Short.'), {})
    expect(container.querySelector('.td-post-more')).toBeNull()
    await render(post('word '.repeat(60)), {})
    expect(container.querySelector('[data-folded]')).not.toBeNull()
    click(container.querySelector('.td-post-more'))
    expect(container.querySelector('[data-folded]')).toBeNull()
  })

  it('marks a cell that has a note and hides the column holding it', async () => {
    await render(
      {
        root: 't',
        elements: {
          t: {
            type: 'DataTable',
            props: {
              rows: [
                { person: 'Ada', hours: 32, why: 'Four entries in week 46.' },
                { person: 'Grace', hours: 40, why: '' },
              ],
              cells: { hours: { noteBy: 'why' } },
            },
          },
        },
      },
      {},
    )
    const headers = [...container.querySelectorAll('thead th')].map(
      (th) => th.textContent,
    )
    expect(headers).toEqual(['person', 'hours'])
    const noted = [...container.querySelectorAll('.td-data-table-note')]
    // Only the row with reasoning is marked; an empty note marks nothing.
    expect(noted.map((el) => el.textContent)).toEqual(['32'])
    // Reachable without a pointer: the note opens from the keyboard too.
    expect(noted[0].getAttribute('tabindex')).toBe('0')
    expect(text()).not.toContain('Four entries')
    click(noted[0])
    expect(
      container.querySelector('.td-data-table-note-popup')?.textContent,
    ).toBe('Four entries in week 46.')
    // The note opens in the table's out-of-flow layer, never as a child of
    // the table's flex column, where it would add a row and shift what is
    // under the table.
    const table = container.querySelector('.td-data-table')!
    expect(
      container
        .querySelector('.td-data-table-note-popup')
        ?.closest('.td-data-table-notes'),
    ).not.toBeNull()
    expect([...table.children].map((child) => child.className)).toEqual([
      'td-data-table-notes',
      'td-data-table-scroll scroll-fade-x',
    ])
  })

  it('draws a status as a badge and a change by its sign', async () => {
    await render(EVERYTHING, {})
    const deltas = [...container.querySelectorAll('.td-data-table-delta')].map(
      (el) => [el.textContent, el.getAttribute('data-direction')],
    )
    expect(deltas).toEqual([
      ['+6', 'up'],
      ['−4', 'down'],
      ['+2', 'up'],
      ['0', null],
    ])
    const badges = [
      ...container.querySelectorAll('.td-data-table td .td-tag'),
    ].map((el) => [el.textContent, el.getAttribute('data-td-variant')])
    // A value with no tone given draws neutral, not as a guess.
    expect(badges).toEqual([
      ['On track', 'success'],
      ['At risk', 'destructive'],
      ['On track', 'success'],
      ['Waiting', 'secondary'],
    ])
  })

  it('marks done items, and yes or no in a comparison', async () => {
    await render(EVERYTHING, {})
    expect(
      [...container.querySelectorAll('.td-checklist li')].map((li) =>
        li.hasAttribute('data-done'),
      ),
    ).toEqual([true, false, false])
    const compare = container.querySelector('.td-compare')
    expect(compare?.querySelector('[aria-label="Yes"]')).not.toBeNull()
    expect(compare?.querySelector('[aria-label="No"]')).not.toBeNull()
    // The recommended column is marked from its name to its last row.
    expect(compare?.querySelectorAll('[data-recommended]')).toHaveLength(5)
  })

  it('opens a link card in a new tab, and refuses anything but a web address', async () => {
    await render(EVERYTHING, {})
    const link = container.querySelector<HTMLAnchorElement>('a.td-link')
    expect(link?.getAttribute('href')).toBe(
      'https://www.example.com/playbook/proposal-reviews',
    )
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer')
    expect(link?.textContent).toContain('example.com')

    const card = (url: string) => ({
      root: 'l',
      elements: { l: { type: 'LinkCard', props: { url, title: 'Open me' } } },
    })
    for (const url of ['javascript:alert(1)', 'data:text/html,x', '/local']) {
      const result = await tree.validate(card(url), genUiCatalog)
      expect(result.issues?.length, url).toBeGreaterThan(0)
      await render(card(url), {})
      expect(container.querySelector('a'), url).toBeNull()
    }
  })

  it('marks the highlighted bars of a spark and says what it shows', async () => {
    await render(EVERYTHING, {})
    const spark = container.querySelector('.td-spark-bars')
    expect(spark?.getAttribute('aria-label')).toContain('weeks 4 and 7')
    expect(
      [...(spark?.children ?? [])].map((bar) =>
        bar.hasAttribute('data-marked'),
      ),
    ).toEqual([false, false, false, true, false, false, true, false])
  })

  it('hands an email to the mail app, and a post on X to X', async () => {
    await render(EVERYTHING, {})
    const mail = container.querySelector(
      'a.td-action[aria-label="Open in mail app"]',
    )
    expect(mail?.getAttribute('href')).toMatch(
      /^mailto:sales%40example\.com\?subject=Pipeline%20review/,
    )
    // LinkedIn has no way to take text, so its post is copy-only.
    expect(container.querySelector('[aria-label="Open in X"]')).toBeNull()
    await render(
      {
        root: 'p',
        elements: {
          p: {
            type: 'SocialPost',
            props: { platform: 'x', author: 'Sam Rivera', text: 'Hi & bye' },
          },
        },
      },
      {},
    )
    expect(container.querySelector('a.td-action')?.getAttribute('href')).toBe(
      'https://x.com/intent/post?text=Hi%20%26%20bye',
    )
  })

  it('draws a dashboard: a rail, flat metrics in cards, a filtered table', async () => {
    const result = await tree.validate(DASHBOARD_VIEW, genUiCatalog)
    expect(tree.formatIssues(result.issues ?? [])).toBe('')
    await render(DASHBOARD_VIEW, {})

    const headers = [...container.querySelectorAll('thead th')].map(
      (th) => th.textContent,
    )
    // The columns that only carry a tone, an address, the group or the
    // filter are read, never drawn.
    expect(headers).toEqual([
      'Term',
      'Current',
      'Proposal',
      'Counter-offer',
      'Source',
    ])
    const tones = [
      ...container.querySelectorAll('.td-data-table td [data-tone]'),
    ].map((el) => [el.textContent, el.getAttribute('data-tone')])
    expect(tones).toContainEqual(['€1,842,100', 'danger'])
    expect(tones).toContainEqual(['€1,757,600', 'success'])
    expect(
      container.querySelector('a.td-data-table-link')?.getAttribute('href'),
    ).toBe('https://example.com/contracts/msa#11-2')

    const chips = [
      ...container.querySelectorAll('.td-data-table-toolbar [role="tab"]'),
    ]
    expect(chips.map((chip) => chip.textContent)).toEqual([
      'All',
      'Changed',
      'Unchanged',
    ])
    const terms = () =>
      [...container.querySelectorAll('.td-data-table td:first-child')].map(
        (td) => td.textContent,
      )
    expect(terms()).toHaveLength(6)
    click(chips[2])
    expect(terms()).toEqual(['Term', 'Uptime target'])
    click(chips[0])
    expect(terms()).toHaveLength(6)

    // A metric in a card is marked as the card's own number (the widget CSS
    // drops its tile); the three on the canvas are not inside a card.
    expect(container.querySelectorAll('.td-panel .td-metric')).toHaveLength(4)
    expect(container.querySelectorAll('.td-metric')).toHaveLength(7)
    expect(container.querySelector('.td-panel-accent')).not.toBeNull()
  })

  it('switches tabs', async () => {
    await render(EVERYTHING, {})
    const chartTab = [...container.querySelectorAll('[role="tab"]')].find(
      (t) => t.textContent === 'Chart',
    )
    await act(async () => {
      chartTab?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(text()).not.toContain('Negotiation')
    expect(chartTab?.getAttribute('aria-selected')).toBe('true')
  })

  it('leaves the scope off under a brand theme', async () => {
    await act(async () => {
      root.render(
        React.createElement(GenUiView, {
          spec: EVERYTHING,
          data: {},
          inheritTheme: true,
        }),
      )
    })
    expect(container.querySelector('.genui-scope')).toBeNull()
  })

  const bound = {
    root: 'm',
    elements: {
      m: {
        type: 'Metric',
        props: { label: 'Deals', value: { $data: 'count' } },
      },
    },
  }

  it('waits as the component itself, masked, while data loads', async () => {
    await render(bound, undefined)
    // The metric is drawn for real, with a stand-in for its number, so the
    // placeholder is the size of what is coming.
    const ghost = container.querySelector('.td-ghost')
    expect(ghost?.querySelector('.td-metric')).not.toBeNull()
    expect(text()).not.toContain('42')
    // Not there for a screen reader or the keyboard: the view says it is busy.
    expect(ghost?.getAttribute('aria-hidden')).toBe('true')
    expect(ghost?.hasAttribute('inert')).toBe(true)
    expect(container.firstElementChild?.getAttribute('aria-busy')).toBe('true')
  })

  it('waits as a drawn placeholder where nothing can stand in for the data', async () => {
    await render(
      {
        root: 'c',
        elements: {
          c: {
            type: 'Chart',
            props: { kind: 'bar', x: 'a', y: 'b', data: { $data: 'rows' } },
          },
        },
      },
      undefined,
    )
    expect(container.querySelector('.td-ghost')).toBeNull()
    expect(
      container.querySelector('.td-wait')?.getAttribute('data-shape'),
    ).toBe('chart')
  })

  it('waits at the size a list was last time, for a view that is remembered', async () => {
    forgetShapes()
    const table = {
      root: 't',
      elements: {
        t: {
          type: 'DataTable',
          props: { columns: ['Stage', 'Deals'], rows: { $data: 'rows' } },
        },
      },
    }
    const rows = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ Stage: `S${i}`, Deals: i }))
    const waitingRows = () =>
      container.querySelectorAll('.td-ghost tbody tr').length
    const open = async (data: Record<string, unknown> | undefined) => {
      act(() => root.unmount())
      root = createRoot(container)
      await renderProps({ spec: table, data, memoryKey: 'file_a' })
    }
    // Never seen: a typical size.
    await open(undefined)
    expect(waitingRows()).toBe(5)
    // Seen with seven rows: seven the next time it waits.
    await open({ rows: rows(7) })
    await open(undefined)
    expect(waitingRows()).toBe(7)
    // Only the count is kept: the placeholder holds none of the values.
    expect(text()).not.toContain('S3')
    // Another view remembers nothing of this one.
    act(() => root.unmount())
    root = createRoot(container)
    await renderProps({ spec: table, data: undefined, memoryKey: 'file_b' })
    expect(waitingRows()).toBe(5)
    forgetShapes()
  })

  it('settles a node in when the data it waited for lands, and only that node', async () => {
    await render(bound, undefined)
    await render(bound, { count: 42 })
    expect(container.querySelector('.td-ghost, .td-wait')).toBeNull()
    expect(container.querySelector('.genui-arrive')?.textContent).toContain(
      '42',
    )
    expect(container.firstElementChild?.hasAttribute('aria-busy')).toBe(false)
    // A view whose data was there from the start draws still.
    act(() => root.unmount())
    root = createRoot(container)
    await render(bound, { count: 42 })
    expect(container.querySelector('.genui-arrive')).toBeNull()
  })

  it('fills a bound prop from data', async () => {
    await render(bound, { count: 42 })
    expect(text()).toContain('42')
    expect(text()).toContain('Deals')
  })

  it('waits, rather than reporting it missing, while newer data loads', async () => {
    await act(async () => {
      root.render(
        React.createElement(GenUiView, {
          spec: bound,
          data: {},
          loading: true,
        }),
      )
    })
    expect(text()).not.toContain("can't be shown")
    expect(container.querySelector('.td-ghost')).not.toBeNull()
  })

  it('says so in place when a binding has no data once loaded', async () => {
    await render(bound, {})
    expect(text()).toContain("Metric can't be shown.")
    expect(container.querySelector('.td-ghost')).toBeNull()
  })

  it('draws what it can of a broken spec', async () => {
    await render(
      {
        root: 's',
        elements: {
          s: { type: 'Stack', props: {}, children: ['ok', 'bad'] },
          ok: { type: 'Heading', props: { text: 'Still here' } },
          bad: { type: 'Badge', props: { text: 'x', tone: 'pink' } },
        },
      },
      {},
    )
    expect(text()).toContain('Still here')
    expect(text()).toContain("Badge can't be shown.")
  })

  it('keeps a component that throws to its own place, and retries it on the next edit', async () => {
    const heading = RENDERERS.Heading
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const spec = () => ({
      root: 's',
      elements: {
        s: { type: 'Stack', props: {}, children: ['h', 'b'] },
        h: { type: 'Heading', props: { text: 'Title' } },
        b: { type: 'Badge', props: { text: 'Neighbour' } },
      },
    })
    try {
      RENDERERS.Heading = () => {
        throw new Error('cannot draw')
      }
      await render(spec(), {})
      expect(text()).toContain('Heading failed to draw.')
      expect(text()).toContain('Neighbour')

      RENDERERS.Heading = heading
      await render(spec(), {})
      expect(text()).not.toContain('failed to draw')
      expect(text()).toContain('Title')
    } finally {
      RENDERERS.Heading = heading
      quiet.mockRestore()
    }
  })

  it('reports a failure to onNodeError once, not once per retry', async () => {
    const heading = RENDERERS.Heading
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    captured.mockClear()
    const spec = (title: string) => ({
      root: 'h',
      elements: { h: { type: 'Heading', props: { text: title } } },
    })
    try {
      RENDERERS.Heading = () => {
        throw new Error('cannot draw')
      }
      await render(spec('One'), {})
      // Each edit builds a new node and retries the same failure.
      await render(spec('Two'), {})
      await render(spec('Three'), {})
      expect(captured).toHaveBeenCalledTimes(1)

      RENDERERS.Heading = heading
      await render(spec('Drawn'), {})
      expect(text()).toContain('Drawn')
      RENDERERS.Heading = () => {
        throw new Error('cannot draw')
      }
      await render(spec('Again'), {})
      expect(captured).toHaveBeenCalledTimes(2)
    } finally {
      RENDERERS.Heading = heading
      quiet.mockRestore()
    }
  })
})

describe('DataTable', () => {
  it('keeps self-styled columns visible while hiding lookup-only columns', async () => {
    await render(
      {
        root: 't',
        elements: {
          t: {
            type: 'DataTable',
            props: {
              rows: [
                {
                  URL: 'https://example.com/self',
                  Tone: 'accent',
                  Related: 'Same link',
                  Title: 'Details',
                  lookupUrl: 'https://example.com/details',
                  lookupTone: 'success',
                },
              ],
              cells: {
                URL: { as: 'link', urlBy: 'URL' },
                Tone: { toneBy: 'Tone' },
                Related: { as: 'link', urlBy: 'URL' },
                Title: { as: 'link', urlBy: 'lookupUrl', toneBy: 'lookupTone' },
              },
            },
          },
        },
      },
      {},
    )
    expect(
      [...container.querySelectorAll('thead th')].map((th) => th.textContent),
    ).toEqual(['URL', 'Tone', 'Related', 'Title'])
    expect(
      [...container.querySelectorAll('tbody a')].map((a) =>
        a.getAttribute('href'),
      ),
    ).toEqual([
      'https://example.com/self',
      'https://example.com/self',
      'https://example.com/details',
    ])
    expect(
      container.querySelector('tbody [data-tone="accent"]')?.textContent,
    ).toBe('accent')
  })

  it('still reads a self-styled lookup column when explicit columns omit it', async () => {
    await render(
      {
        root: 't',
        elements: {
          t: {
            type: 'DataTable',
            props: {
              rows: [{ Label: 'Open', URL: 'https://example.com/' }],
              columns: ['Label'],
              cells: {
                Label: { as: 'link', urlBy: 'URL' },
                URL: { as: 'link', urlBy: 'URL' },
              },
            },
          },
        },
      },
      {},
    )
    expect(
      [...container.querySelectorAll('thead th')].map((th) => th.textContent),
    ).toEqual(['Label'])
    expect(container.querySelector('tbody a')?.getAttribute('href')).toBe(
      'https://example.com/',
    )
  })

  const rows = Array.from({ length: 30 }, (_, i) => ({
    Name: `Row ${String(i + 1).padStart(2, '0')}`,
    Score: (i * 7) % 30,
  }))
  const spec = {
    root: 't',
    elements: {
      t: {
        type: 'DataTable',
        props: { rows: { $data: 'rows' }, search: true, pageSize: 10 },
      },
    },
  }
  const bodyRows = () => container.querySelectorAll('tbody tr')

  it('pages, searches and sorts locally', async () => {
    await render(spec, { rows })
    expect(bodyRows()).toHaveLength(10)
    expect(container.querySelector('[aria-label="Pagination"]')).not.toBeNull()
    expect(text()).toContain('30 rows')

    const input = container.querySelector(
      'input[type="search"]',
    ) as HTMLInputElement
    act(() => {
      const setValue = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )!.set!
      setValue.call(input, 'Row 2')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    // Row 20–29.
    expect(bodyRows()).toHaveLength(10)
    expect(text()).toContain('10 of 30 rows')
    expect(bodyRows()[0]?.textContent).toContain('Row 20')
    expect(container.querySelector('[aria-label="Pagination"]')).toBeNull()

    const scoreHeader = [...container.querySelectorAll('th button')].find((b) =>
      b.textContent?.startsWith('Score'),
    )
    click(scoreHeader)
    click(scoreHeader)
    const firstScore = bodyRows()[0]?.querySelectorAll('td')[1]?.textContent
    expect(Number(firstScore)).toBe(
      Math.max(
        ...rows.filter((r) => r.Name.includes('Row 2')).map((r) => r.Score),
      ),
    )
    expect(container.querySelector('th[aria-sort="descending"]')).not.toBeNull()
  })

  const grouped = {
    root: 't',
    elements: {
      t: {
        type: 'DataTable',
        props: {
          groupBy: 'Team',
          columns: ['Name', 'Score'],
          pageSize: 5,
          rows: [
            { Team: 'Red', Name: 'Ada', Score: 3 },
            { Team: 'Blue', Name: 'Grace', Score: 9 },
            { Team: 'Red', Name: 'Linus', Score: 7 },
            { Team: null, Name: 'Margaret', Score: 1 },
            ...Array.from({ length: 8 }, (_, i) => ({
              Team: 'Blue',
              Name: `Extra ${i}`,
              Score: i,
            })),
          ],
        },
      },
    },
  }
  const groupHeadings = () =>
    [...container.querySelectorAll('.td-data-table-group button')].map(
      (b) => b.textContent,
    )

  it('gathers rows under a heading per group, without paging', async () => {
    await render(grouped, {})
    // First-arrival order, each with its row count; blanks get their own.
    // The count carries its unit for a screen reader ("2 rows").
    expect(groupHeadings()).toEqual(['Red2 rows', 'Blue9 rows', 'None1 row'])
    // The group column is the heading, not a column.
    expect(
      [...container.querySelectorAll('thead th')].map((th) => th.textContent),
    ).toEqual(['Name', 'Score'])
    // 12 rows and a page size of 5: all shown, no pager.
    expect(
      container.querySelectorAll('tbody tr:not(.td-data-table-group)'),
    ).toHaveLength(12)
    expect(container.querySelector('[aria-label="Pagination"]')).toBeNull()
  })

  it('folds a group, and sorts inside each group', async () => {
    await render(grouped, {})
    const red = container.querySelector('.td-data-table-group button')
    click(red)
    expect(red?.getAttribute('aria-expanded')).toBe('false')
    expect(text()).not.toContain('Ada')
    expect(text()).toContain('Grace')
    click(red)
    expect(text()).toContain('Ada')

    const scoreHeader = [...container.querySelectorAll('thead th button')].find(
      (b) => b.textContent?.startsWith('Score'),
    )
    click(scoreHeader)
    click(scoreHeader)
    // Descending by score, yet Red still leads: groups hold their order.
    expect(groupHeadings()[0]).toBe('Red2 rows')
    const redRows = container
      .querySelector('tbody')
      ?.querySelectorAll('tr:not(.td-data-table-group)')
    expect([...(redRows ?? [])].map((tr) => tr.textContent)).toEqual([
      'Linus7',
      'Ada3',
    ])
  })
})

describe('groupRows', () => {
  it('keeps first-arrival order for groups and row order within them', () => {
    const rows = [
      ['b', 1],
      ['a', 2],
      ['b', 3],
      [null, 4],
    ]
    expect(groupRows(rows, (row) => row[0])).toEqual([
      {
        label: 'b',
        rows: [
          ['b', 1],
          ['b', 3],
        ],
      },
      { label: 'a', rows: [['a', 2]] },
      { label: '', rows: [[null, 4]] },
    ])
  })
})

describe('initials', () => {
  it('reads a name, a name with an address, and a bare handle', () => {
    expect(initials('Sam Rivera')).toBe('SR')
    expect(initials('Sam Rivera <sam@example.com>')).toBe('SR')
    expect(initials('Ada Maria Lovelace')).toBe('AL')
    expect(initials('@sam')).toBe('S')
    expect(initials('sam@example.com')).toBe('S')
  })
})

describe('eventWhen', () => {
  it.each([
    '2026-02-29',
    '2026-02-30',
    '2026-04-31',
    '1900-02-29',
    '2026-02-30T10:00',
    '2026-04-31T10:00Z',
    '2026-02-29T10:00+03:00',
  ])('rejects an impossible calendar day: %s', (value) => {
    expect(eventWhen(value)).toBeNull()
  })

  it.each([
    '2024-02-29',
    '2000-02-29',
    '2024-02-29T10:00Z',
    '2026-11-12T00:30+14:00',
  ])('keeps valid calendar days and offset moments: %s', (value) => {
    expect(eventWhen(value)).not.toBeNull()
  })

  it('shows the raw impossible start rather than a normalized day', async () => {
    await render(
      {
        root: 'e',
        elements: {
          e: {
            type: 'CalendarEvent',
            props: { title: 'Invalid day', start: '2026-02-30T10:00' },
          },
        },
      },
      {},
    )
    expect(text()).toContain('2026-02-30T10:00')
    expect(container.querySelector('.td-event-date')).toBeNull()
  })
  // Whether a comma follows the weekday depends on the runtime's locale data,
  // so the day is compared without its punctuation.
  const when = (start: string, end?: string) => {
    const result = eventWhen(start, end, 'en-GB')
    return result && { ...result, line: result.line.replaceAll('y,', 'y') }
  }

  it('reads a bare date as that calendar day, all day', () => {
    expect(when('2026-11-12')).toEqual({
      month: 'Nov',
      day: '12',
      line: 'Thursday 12 November 2026',
    })
  })

  it('gives a time range within a day, and both days across two', () => {
    expect(when('2026-11-12T10:00', '2026-11-12T11:30')?.line).toBe(
      'Thursday 12 November 2026, 10:00 – 11:30',
    )
    expect(when('2026-11-12T22:00', '2026-11-13T01:00')?.line).toBe(
      'Thursday 12 November 2026, 22:00 – Friday 13 November 2026, 1:00',
    )
    expect(when('2026-11-12', '2026-11-14')?.line).toBe(
      'Thursday 12 November 2026 – Saturday 14 November 2026',
    )
  })

  it('is null for a date that does not exist', () => {
    expect(eventWhen('2026-13-40')).toBeNull()
  })
})

describe('metricDelta', () => {
  it.each([
    [12, 'Increase: ', '12'],
    ['-2 pts', 'Decrease: ', '2 pts'],
  ])('announces direction without changing the visible delta: %s', async (delta, direction, label) => {
    await render(
      {
        root: 'm',
        elements: { m: { type: 'Metric', props: { value: 10, delta } } },
      },
      {},
    )
    const change = container.querySelector('.td-delta-amount')
    expect(change?.querySelector('.sr-only')?.textContent).toBe(direction)
    expect(change?.textContent).toBe(`${direction}${label}`)
    expect(change?.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
      'true',
    )
  })
  it('shows a number as it is, whatever the value is formatted as', () => {
    expect(metricDelta(12)).toEqual({ direction: 'up', label: '12' })
    expect(metricDelta(-2.1)).toEqual({ direction: 'down', label: '2.1' })
    expect(metricDelta(0)).toEqual({ direction: undefined, label: '0' })
  })

  it('reads the direction of text from its sign, and keeps the unit', () => {
    expect(metricDelta('+4%')).toEqual({ direction: 'up', label: '4%' })
    expect(metricDelta('-2 pts')).toEqual({ direction: 'down', label: '2 pts' })
    expect(metricDelta('−3')).toEqual({ direction: 'down', label: '3' })
    expect(metricDelta('flat')).toEqual({ direction: undefined, label: 'flat' })
  })
})

describe('mailtoHref', () => {
  it('fills in recipients, subject and body, with mail line ends', () => {
    expect(
      mailtoHref({
        to: 'a@example.com',
        cc: 'b@example.com',
        subject: 'Hi there',
        body: 'One\nTwo',
      }),
    ).toBe(
      'mailto:a%40example.com?cc=b%40example.com&subject=Hi%20there&body=One%0D%0ATwo',
    )
  })

  it('gives no link for a draft too long to survive as one', () => {
    expect(mailtoHref({ subject: 'Long', body: 'x'.repeat(3000) })).toBeNull()
  })
})

describe('linkHost', () => {
  it('names the site without www, and nothing for a non-address', () => {
    expect(linkHost('https://www.example.com/a/b')).toBe('example.com')
    expect(linkHost('not a url')).toBe('')
  })
})

describe('compareCells', () => {
  it('keeps blanks last in both directions', () => {
    const values = [3, null, 10, '', 1]
    expect([...values].sort((a, b) => compareCells(a, b))).toEqual([
      1,
      3,
      10,
      null,
      '',
    ])
    expect([...values].sort((a, b) => compareCells(a, b, true))).toEqual([
      10,
      3,
      1,
      null,
      '',
    ])
  })
})

describe('a view written by a chat tool call', () => {
  const half = {
    root: 'page',
    elements: {
      page: { type: 'Stack', props: {}, children: ['title', 'tile'] },
      title: { type: 'Heading', props: { text: 'Renewal' } },
      // Cut off mid-element: no value yet.
      tile: { type: 'Metric', props: {} },
    },
  }

  it('draws an unfinished element as itself, part drawn, while it streams', async () => {
    await renderProps({ spec: half, data: {}, streaming: true })
    expect(text()).toContain('Renewal')
    expect(text()).not.toContain("can't be shown")
    expect(container.querySelector('.td-ghost .td-metric, .td-ghost [class*="metric"]')).not.toBeNull()
  })

  it('shows what is written of an element as it is written', async () => {
    const writing = {
      root: 'page',
      elements: {
        page: { type: 'Stack', props: {}, children: ['card'] },
        card: { type: 'Card', props: { title: 'Pipel' } },
      },
    }
    await renderProps({ spec: writing, data: {}, streaming: true })
    expect(container.querySelector('.td-ghost')?.textContent).toContain('Pipel')
    // Its children are not named yet: a body of lines holds their place.
    expect(container.querySelector('.td-ghost .td-wait')).not.toBeNull()
  })

  it('grows a column at its foot: nothing waits below what is written', async () => {
    const named = {
      root: 'page',
      elements: { page: { type: 'Stack', props: {}, children: ['title', 'later'] }, title: half.elements.title },
    }
    await renderProps({ spec: named, data: {}, streaming: true })
    expect(container.querySelectorAll('.genui-slot')).toHaveLength(2)
    expect(container.querySelector('.td-wait')).toBeNull()
  })

  it('holds a grid as one block while it is written, then a column for every child it names', async () => {
    const elements = {
      page: { type: 'Stack', props: {}, children: ['grid'] },
      grid: { type: 'Grid', props: { columns: 2 }, children: ['one', 'two'] },
    }
    // The page and the grid (being written): its children may not all be
    // named yet, so it waits as one block, not a column per name so far.
    await renderProps({ spec: { root: 'page', elements }, data: {}, streaming: true })
    expect(container.querySelectorAll('.genui-slot')).toHaveLength(2)
    expect(container.querySelectorAll('.td-wait')).toHaveLength(1)
    expect(container.querySelector('.td-ghost')).toBeNull()

    const next = { ...elements, one: { type: 'Metric', props: {} } }
    await renderProps({ spec: { root: 'page', elements: next }, data: {}, streaming: true })
    // The grid has landed: the first tile is being written, and the second
    // already holds its column.
    expect(container.querySelectorAll('.genui-slot')).toHaveLength(4)
    expect(container.querySelectorAll('.td-wait')).toHaveLength(1)
    expect(container.querySelectorAll('.td-ghost')).toHaveLength(1)
  })

  it('draws a table being written with the rows written so far', async () => {
    const table = {
      root: 'page',
      elements: {
        page: { type: 'Stack', props: {}, children: ['table'] },
        table: {
          type: 'DataTable',
          props: { columns: ['A'], rows: Array.from({ length: 6 }, (_, i) => ({ A: i })) },
        },
      },
    }
    await renderProps({ spec: table, data: {}, streaming: true })
    expect(container.querySelectorAll('.td-ghost tbody tr')).toHaveLength(6)
  })

  it('drops the skeletons once the stream ends unfinished', async () => {
    await renderProps({ spec: half, data: {}, streaming: true })
    await renderProps({ spec: half, data: {}, streaming: false })
    expect(text()).toContain('Renewal')
    expect(container.querySelector('.td-wait')).toBeNull()
  })

  it('is live while it streams and stays live once it has been', async () => {
    await renderProps({ spec: half, data: {}, streaming: true })
    expect(container.querySelector('[data-live]')).not.toBeNull()
    await renderProps({ spec: half, data: {}, streaming: false })
    expect(container.querySelector('[data-live]')).not.toBeNull()
  })

  it('draws still when it was never streamed here: a reloaded answer', async () => {
    await renderProps({ spec: half, data: {}, streaming: false })
    expect(container.querySelector('[data-live]')).toBeNull()
    // Cut off by Stop: still nothing for the unfinished element, no notice.
    expect(text()).toContain('Renewal')
    expect(text()).not.toContain("can't be shown")
  })

  it('draws referenced rows from the answer snapshot and keeps them on reload', async () => {
    const input = {
      root: 'table',
      elements: {
        table: {
          type: 'DataTable',
          props: { columns: ['Company'], rows: { $data: 'query_1' } },
        },
      },
    }
    const output = {
      shown: true,
      tree: {
        root: 'table',
        elements: {
          table: {
            type: 'DataTable',
            props: { columns: ['Company'], rows: [{ Company: 'Acme' }] },
          },
        },
      },
    }
    await renderProps({
      spec: shownUiSpec(input, undefined),
      data: {},
      streaming: true,
    })
    // Its rows wait as stand-ins, masked: not a row of the answer yet.
    expect(container.querySelector('.td-ghost')).not.toBeNull()
    expect(text()).not.toContain('Acme')
    await renderProps({
      spec: shownUiSpec(input, output),
      data: {},
      streaming: false,
    })
    expect(container.querySelector('td')?.textContent).toBe('Acme')

    // A reopened chat has only its serialized answer; no query runs again.
    const saved = JSON.parse(JSON.stringify({ input, output }))
    await act(async () => root.render(null))
    await renderProps({
      spec: shownUiSpec(saved.input, saved.output),
      data: {},
      streaming: false,
    })
    expect(container.querySelector('td')?.textContent).toBe('Acme')
    expect(container.querySelector('[data-live]')).toBeNull()
  })

  it('a view file keeps its notice for an element that cannot draw', async () => {
    await render(half, {})
    expect(text()).toContain("Metric can't be shown.")
    expect(container.querySelector('[data-live]')).toBeNull()
  })
})
