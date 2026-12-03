// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markdown, tree } from '@intentface/ui/generative'
import { genUiCatalog } from '@shared/lib/genui/catalog'
import { GenUiView } from '@/components/genui/genui-view'

// The calendar words its dates in the reader's locale, and these tests read
// those words. Whatever machine runs them, a formatter asked for no locale
// gets en-US: set before the calendar is imported, which is when it builds
// its formatters.
vi.hoisted(() => {
  const Native = Intl.DateTimeFormat
  Intl.DateTimeFormat = new Proxy(Native, {
    construct: (target, [locales, options]) =>
      new target(locales ?? 'en-US', options),
    apply: (target, _self, [locales, options]) =>
      target(locales ?? 'en-US', options),
  })
})

vi.mock('@sentry/react', () => ({ captureException: vi.fn() }))
;(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  // A fixed "now": the 12th of November 2026.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 12, 9, 0))
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
})

const calendar = (props: Record<string, unknown>) => ({
  root: 'c',
  elements: { c: { type: 'Calendar', props } },
})

async function render(spec: unknown) {
  await act(async () => {
    root.render(React.createElement(GenUiView, { spec, data: {} }))
  })
}

const click = (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to click')
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

const title = () => container.querySelector('.td-calendar-title')?.textContent
const cell = (day: string) =>
  container.querySelector(`.td-calendar-grid time[datetime="${day}"]`)
    ?.parentElement
const label = (name: string) =>
  container.querySelector(`[aria-label="${name}"]`)

const EVENTS = [
  { start: '2026-11-03T10:00', title: 'Interview', kind: 'call' },
  { start: '2026-11-12', title: 'Launch', kind: 'milestone' },
  { start: '2026-11-16', end: '2026-11-18', title: 'Offsite' },
]

describe('Calendar', () => {
  it('opens on the month of its first event and heads the columns with weekdays', async () => {
    // Not this month (the tests' "now" is November 2026), or opening on
    // today's month would pass as well.
    const events = [
      { start: '2027-03-09T10:00', title: 'Kick-off' },
      { start: '2027-04-02', title: 'Review' },
    ]
    await render(calendar({ events, weekStart: 'monday' }))
    expect(title()).toBe('March 2027')
    const heads = [...container.querySelectorAll('.td-calendar-grid th')]
    expect(heads).toHaveLength(7)
    expect(heads[0].getAttribute('scope')).toBe('col')
    expect(heads[0].querySelector('abbr')?.getAttribute('title')).toBe('Monday')
  })

  it('opens on the month it is told to', async () => {
    await render(calendar({ events: EVENTS, month: '2027-02' }))
    expect(title()).toBe('February 2027')
  })

  it('shows Monday to Friday for a work week', async () => {
    await render(calendar({ events: EVENTS, week: 'work' }))
    expect(container.querySelectorAll('.td-calendar-grid th')).toHaveLength(5)
    expect(cell('2026-11-14')).toBeUndefined()
  })

  it('puts each event on its day, with its time where it has one', async () => {
    await render(
      calendar({
        events: EVENTS,
        kindBy: 'kind',
        kinds: { milestone: { tone: 'success', icon: 'flag' } },
      }),
    )
    const interview = cell('2026-11-03')?.querySelector('.td-calendar-event')
    expect(
      interview?.querySelector('.td-calendar-event-title')?.textContent,
    ).toBe('Interview')
    expect(interview?.querySelector('time')?.textContent).toMatch(/10[:.]00/)
    const launch = cell('2026-11-12')?.querySelector('.td-calendar-event')
    expect(launch?.getAttribute('data-tone')).toBe('success')
    expect(launch?.querySelector('time')).toBeNull()
    expect(launch?.querySelector('.td-icon')).not.toBeNull()
  })

  it('carries an event across the days it covers, quieter after the first', async () => {
    await render(calendar({ events: EVENTS }))
    const on = (day: string) => cell(day)?.querySelector('.td-calendar-event')
    expect(on('2026-11-16')?.hasAttribute('data-continues')).toBe(false)
    expect(on('2026-11-17')?.hasAttribute('data-continues')).toBe(true)
    expect(on('2026-11-18')?.textContent).toContain('Offsite')
    expect(on('2026-11-19')).toBeFalsy()
  })

  it('marks today, for the eye and for a screen reader', async () => {
    await render(calendar({ events: EVENTS }))
    const today = cell('2026-11-12')
    expect(today?.getAttribute('aria-current')).toBe('date')
    expect(container.querySelectorAll('[aria-current="date"]')).toHaveLength(1)
  })

  it('folds a crowded day and opens it on request', async () => {
    const events = [9, 10, 11, 12, 13].map((hour) => ({
      start: `2026-11-05T${String(hour).padStart(2, '0')}:00`,
      title: `Call ${hour}`,
    }))
    await render(calendar({ events }))
    const day = () => cell('2026-11-05')
    expect(day()?.querySelectorAll('.td-calendar-event')).toHaveLength(2)
    const more = day()?.querySelector('.td-calendar-more')
    expect(more?.textContent).toBe('+3 more')
    expect(more?.getAttribute('aria-expanded')).toBe('false')
    click(more)
    expect(day()?.querySelectorAll('.td-calendar-event')).toHaveLength(5)
    expect(day()?.querySelector('.td-calendar-more')?.textContent).toBe(
      'Show fewer',
    )
  })

  it('pages between months and comes back to today', async () => {
    await render(calendar({ events: EVENTS }))
    // On the current month there is nowhere for "Today" to go.
    expect(container.querySelector('.td-calendar-today')).toBeNull()
    click(label('Next month'))
    expect(title()).toBe('December 2026')
    click(label('Next month'))
    expect(title()).toBe('January 2027')
    click(container.querySelector('.td-calendar-today'))
    expect(title()).toBe('November 2026')
    click(label('Previous month'))
    expect(title()).toBe('October 2026')
  })

  it('says how many rows it could not place', async () => {
    await render(
      calendar({
        events: [
          ...EVENTS,
          { start: 'soon', title: 'Someday' },
          { title: 'Undated' },
        ],
      }),
    )
    expect(container.querySelector('.td-calendar-note')?.textContent).toBe(
      '2 rows have no date and are not shown.',
    )
  })

  it('lists the same days as an agenda, for a narrow container', async () => {
    await render(calendar({ events: EVENTS }))
    const days = [
      ...container.querySelectorAll('.td-calendar-agenda > li > time'),
    ]
    expect(days.map((day) => day.getAttribute('datetime'))).toEqual([
      '2026-11-03',
      '2026-11-12',
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
    ])
  })

  it('reads as a list of every event in Markdown, whatever month is shown', async () => {
    const spec = calendar({ events: EVENTS, kindBy: 'kind', month: '2027-02' })
    expect((await tree.validate(spec, genUiCatalog)).issues ?? []).toEqual([])
    expect(markdown.tree(spec as never, genUiCatalog)).toBe(
      [
        '- 2026-11-03T10:00: Interview (call)',
        '- 2026-11-12: Launch (milestone)',
        '- 2026-11-16 to 2026-11-18: Offsite',
      ].join('\n'),
    )
  })

  it('refuses a month that is not one', async () => {
    const result = await tree.validate(
      calendar({ events: [], month: '2026-13' }),
      genUiCatalog,
    )
    expect(result.issues?.length).toBeGreaterThan(0)
  })
})

describe('Calendar, week and day', () => {
  const WEEK = [
    { start: '2026-11-10T09:00', end: '2026-11-10T10:30', title: 'Review' },
    { start: '2026-11-10T09:30', end: '2026-11-10T10:00', title: 'Call' },
    { start: '2026-11-12', title: 'Launch' },
    { start: '2026-11-13T07:00', end: '2026-11-13T07:30', title: 'Flight' },
  ]
  const columns = () => [...container.querySelectorAll('.td-calendar-column')]
  const view = (name: string) =>
    [...container.querySelectorAll('.td-calendar-views button')].find(
      (button) => button.textContent === name,
    )
  const pressed = () =>
    container.querySelector('.td-calendar-views [aria-pressed="true"]')
      ?.textContent

  it('opens as a week on the day it is told, one column a day', async () => {
    await render(
      calendar({
        events: WEEK,
        view: 'week',
        date: '2026-11-12',
        weekStart: 'monday',
      }),
    )
    expect(pressed()).toBe('Week')
    expect(container.querySelector('.td-calendar-grid')).toBeNull()
    expect(
      columns().map((column) => column.getAttribute('aria-label')),
    ).toEqual([
      'Monday, November 9',
      'Tuesday, November 10',
      'Wednesday, November 11',
      'Thursday, November 12',
      'Friday, November 13',
      'Saturday, November 14',
      'Sunday, November 15',
    ])
    expect(title()).toMatch(/Nov 9.*15, 2026/)
  })

  it('places a timed event by its start and length, and overlapping ones side by side', async () => {
    await render(calendar({ events: WEEK, view: 'week', weekStart: 'monday' }))
    // The hours run from 7 (the flight) to 18: eleven of them.
    const blocks = [
      ...columns()[1].querySelectorAll<HTMLElement>('.td-calendar-block'),
    ].map((block) => [
      block.querySelector('.td-calendar-event-title')?.textContent,
      Math.round(Number.parseFloat(block.style.top) * 100) / 100,
      Math.round(Number.parseFloat(block.style.height) * 100) / 100,
      block.style.left,
      block.style.width,
    ])
    expect(blocks).toEqual([
      ['Review', 18.18, 13.64, '0%', '50%'],
      ['Call', 22.73, 4.55, '50%', '50%'],
    ])
    expect(
      columns()[1].querySelector('.td-calendar-block time')?.textContent,
    ).toMatch(/9[:.]00.*10[:.]30/)
  })

  it('keeps an event without a time in the band above the hours', async () => {
    await render(calendar({ events: WEEK, view: 'week', weekStart: 'monday' }))
    const band = container.querySelector(
      '.td-calendar-allday [aria-label="Thursday, November 12, all day"]',
    )
    expect(band?.textContent).toContain('Launch')
    expect(columns()[3].textContent).not.toContain('Launch')
  })

  it("marks today and the time it is, in today's column only", async () => {
    await render(calendar({ events: WEEK, view: 'week', weekStart: 'monday' }))
    expect(
      columns().map((column) => column.hasAttribute('data-today')),
    ).toEqual([false, false, false, true, false, false, false])
    expect(container.querySelectorAll('.td-calendar-now')).toHaveLength(1)
    expect(
      columns()[3]
        .querySelector('.td-calendar-now')
        ?.getAttribute('aria-hidden'),
    ).toBe('true')
  })

  it('pages a week at a time and comes back to today', async () => {
    await render(calendar({ events: WEEK, view: 'week', weekStart: 'monday' }))
    expect(container.querySelector('.td-calendar-today')).toBeNull()
    click(label('Next week'))
    expect(columns()[0].getAttribute('aria-label')).toBe('Monday, November 16')
    click(container.querySelector('.td-calendar-today'))
    expect(columns()[0].getAttribute('aria-label')).toBe('Monday, November 9')
  })

  it('opens a day from its heading in the week, and pages day by day', async () => {
    await render(calendar({ events: WEEK, view: 'week', weekStart: 'monday' }))
    click(label('Tuesday, November 10, open day'))
    expect(pressed()).toBe('Day')
    expect(title()).toBe('Tuesday, November 10, 2026')
    expect(columns()).toHaveLength(1)
    expect(columns()[0].textContent).toContain('Review')
    // A single day has no headings to open and no list to fall back to.
    expect(container.querySelector('.td-calendar-dayhead')).toBeNull()
    expect(container.querySelector('.td-calendar-agenda')).toBeNull()
    click(label('Next day'))
    expect(title()).toBe('Wednesday, November 11, 2026')
  })

  it('switches from a month to the week that holds today, and back to the month', async () => {
    await render(
      calendar({ events: WEEK, month: '2026-11', weekStart: 'monday' }),
    )
    click(view('Week'))
    expect(columns()[3].hasAttribute('data-today')).toBe(true)
    click(view('Month'))
    expect(title()).toBe('November 2026')
    expect(container.querySelector('.td-calendar-grid')).not.toBeNull()
  })

  it('opens a month it paged to on its first event, not on an empty first week', async () => {
    await render(
      calendar({
        events: [...WEEK, { start: '2026-12-17T10:00', title: 'Review' }],
        weekStart: 'monday',
      }),
    )
    click(label('Next month'))
    click(view('Week'))
    expect(columns()[3].getAttribute('aria-label')).toBe(
      'Thursday, December 17',
    )
  })

  it('stays on the view shown when its own button is pressed again', async () => {
    await render(calendar({ events: WEEK, view: 'week' }))
    click(view('Week'))
    expect(pressed()).toBe('Week')
  })

  it("lists a week's days as an agenda, for a narrow container", async () => {
    await render(calendar({ events: WEEK, view: 'week', weekStart: 'monday' }))
    expect(
      [...container.querySelectorAll('.td-calendar-agenda > li > time')].map(
        (day) => day.getAttribute('datetime'),
      ),
    ).toEqual(['2026-11-10', '2026-11-12', '2026-11-13'])
  })

  it('refuses a view or a day that is not one', async () => {
    for (const props of [{ view: 'year' }, { date: '2026-13-01' }]) {
      const result = await tree.validate(
        calendar({ events: [], ...props }),
        genUiCatalog,
      )
      expect(result.issues?.length).toBeGreaterThan(0)
    }
  })

  it('ends an event that runs to midnight at midnight, at the foot of the day', async () => {
    await render(
      calendar({
        events: [
          { start: '2026-11-12T22:00', end: '2026-11-13T00:00', title: 'Late' },
        ],
        view: 'day',
        date: '2026-11-12',
      }),
    )
    const block = container.querySelector<HTMLElement>('.td-calendar-block')
    // The hours run 8 to 24: it starts fourteen sixteenths down and fills
    // the rest.
    expect(Number.parseFloat(block?.style.top ?? '')).toBeCloseTo(87.5)
    expect(Number.parseFloat(block?.style.height ?? '')).toBeCloseTo(12.5)
    expect(block?.querySelector('time')?.textContent).toMatch(
      /10[:.]00.*12[:.]00/,
    )
  })

  it('forgets where the reader paged once the view opens another way, for good', async () => {
    const opened = (month: string) => calendar({ events: WEEK, month })
    await render(opened('2026-11'))
    click(label('Next month'))
    expect(title()).toBe('December 2026')
    await render(opened('2027-03'))
    expect(title()).toBe('March 2027')
    // Back to the first opening: it opens there, not where it was paged to.
    await render(opened('2026-11'))
    expect(title()).toBe('November 2026')
  })

  it('keeps where the reader paged across a redraw of the same view', async () => {
    const spec = calendar({ events: WEEK, month: '2026-11' })
    await render(spec)
    click(label('Next month'))
    await render({ ...spec })
    expect(title()).toBe('December 2026')
  })

  it('goes to the day it is when Today is pressed, not the day it was opened', async () => {
    await render(calendar({ events: WEEK, view: 'day', date: '2026-11-20' }))
    // Left open overnight.
    vi.setSystemTime(new Date(2026, 10, 13, 8, 0))
    click(container.querySelector('.td-calendar-today'))
    expect(title()).toBe('Friday, November 13, 2026')
  })
})
