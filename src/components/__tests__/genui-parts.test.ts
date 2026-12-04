// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { markdown, tree } from '@intentface/ui/generative'
import { genUiCatalog, isRichRow } from '@shared/lib/genui/catalog'
import { GenUiView } from '@/components/genui/genui-view'
import { uploadSrc } from '@/components/genui/image'
import { smoothPath } from '@/components/genui/objects'
import { HEATMAP_GRID_LIMIT } from '@shared/lib/genui/catalog'

;(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const one = (type: string, props: Record<string, unknown>) => ({
  root: 'x',
  elements: { x: { type, props } },
})

async function render(spec: unknown) {
  await act(async () => {
    root.render(React.createElement(GenUiView, { spec, data: {} }))
  })
}

describe('List rows', () => {
  it('stays a bulleted list when its rows are only words', async () => {
    await render(
      one('List', { rows: ['Lead', { title: 'Qualified', detail: 'two' }] }),
    )
    expect(container.querySelector('.td-rows')).toBeNull()
    expect(container.querySelectorAll('ul > li')).toHaveLength(2)
  })

  it('draws as rows once a row carries more, every row in the same form', async () => {
    await render(
      one('List', {
        rows: [
          {
            title: 'Kim Ito',
            avatar: 'Kim Ito',
            value: '14',
            badge: 'On track',
            badgeTone: 'success',
          },
          'Sam Rivera',
        ],
      }),
    )
    const rows = [...container.querySelectorAll('.td-rows > li > .td-row')]
    expect(rows).toHaveLength(2)
    expect(rows[0].querySelector('.td-row-value')?.textContent).toBe('14')
    expect(rows[0].querySelector('.td-badge')?.textContent).toBe('On track')
    expect(rows[1].querySelector('.td-row-title')?.textContent).toBe(
      'Sam Rivera',
    )
  })

  it('numbers the rows of an ordered list where a row leads with nothing', async () => {
    await render(
      one('List', {
        ordered: true,
        rows: [
          { title: 'Assign owners', value: '3' },
          { title: 'Review', icon: 'check' },
        ],
      }),
    )
    const leads = [...container.querySelectorAll('.td-row-lead')]
    expect(leads[0].getAttribute('data-kind')).toBe('text')
    expect(leads[0].textContent).toBe('1')
    expect(leads[1].getAttribute('data-kind')).toBe('icon')
  })

  it('knows a rich row from a plain one', () => {
    expect(isRichRow({ title: 'a', detail: 'b' })).toBe(false)
    expect(isRichRow({ title: 'a', value: 0 })).toBe(true)
    expect(isRichRow({ title: 'a', badge: '' })).toBe(false)
    expect(isRichRow('a')).toBe(false)
  })
})

describe('Row', () => {
  it('links its title to a web address, and to nothing else', async () => {
    await render(
      one('Row', { title: 'Northwind', url: 'https://www.example.com/n' }),
    )
    const link = container.querySelector('.td-row-title a')
    expect(link?.getAttribute('href')).toBe('https://www.example.com/n')
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer')

    const bad = await tree.validate(
      one('Row', { title: 'Northwind', url: 'javascript:alert(1)' }),
      genUiCatalog,
    )
    expect(bad.issues?.length).toBeGreaterThan(0)
  })

  it('hides the initials from a screen reader when the name is beside them', async () => {
    await render(one('Row', { title: 'Kim Ito', avatar: 'Kim Ito' }))
    expect(
      container.querySelector('.td-initials')?.getAttribute('aria-hidden'),
    ).toBe('true')
    await render(one('Row', { title: 'Northwind renewal', avatar: 'Kim Ito' }))
    expect(
      container.querySelector('.td-initials')?.getAttribute('aria-label'),
    ).toBe('Kim Ito')
  })

  it('reads as one Markdown line', async () => {
    const spec = one('Row', {
      lead: '09:00',
      title: 'Pipeline review',
      detail: 'Room 4',
      value: '30 min',
      badge: 'Today',
      url: 'https://www.example.com/a(b)',
    })
    const result = await tree.validate(spec, genUiCatalog)
    expect(result.issues ?? []).toEqual([])
    // `one` builds a loose tree for many components; it was validated above.
    expect(markdown.tree(spec as never, genUiCatalog)).toBe(
      '09:00: [Pipeline review](https://www.example.com/a%28b%29) — Room 4 (30 min) [Today]',
    )
  })
})

describe('Icon, Avatar and AvatarGroup', () => {
  it('names an icon that has a label and hides one that has none', async () => {
    await render(one('Icon', { name: 'flag', label: 'Flagged' }))
    const labelled = container.querySelector('.td-icon')
    expect(labelled?.getAttribute('role')).toBe('img')
    expect(labelled?.getAttribute('aria-label')).toBe('Flagged')
    await render(one('Icon', { name: 'flag' }))
    expect(
      container.querySelector('.td-icon')?.getAttribute('aria-hidden'),
    ).toBe('true')
  })

  it('refuses an icon outside the set', async () => {
    const result = await tree.validate(
      one('Icon', { name: 'rocket' }),
      genUiCatalog,
    )
    expect(result.issues?.length).toBeGreaterThan(0)
  })

  it('draws a company as a rounded square and a person as a circle', async () => {
    await render(one('Avatar', { name: 'Northwind', kind: 'company' }))
    const company = container.querySelector('.td-initials')
    expect(company?.getAttribute('data-kind')).toBe('company')
    expect(company?.textContent).toBe('N')
    await render(one('Avatar', { name: 'Kim Ito' }))
    expect(
      container.querySelector('.td-initials')?.getAttribute('data-kind'),
    ).toBe('person')
    expect(container.querySelector('.td-initials')?.textContent).toBe('KI')
  })

  it('folds a group past its max into a count, and still names everyone', async () => {
    await render(
      one('AvatarGroup', {
        names: ['Kim Ito', 'Sam Rivera', 'Noor Haddad', 'Leo Marsh'],
        max: 2,
      }),
    )
    const group = container.querySelector('.td-avatar-group')
    expect(group?.getAttribute('aria-label')).toBe(
      'Kim Ito, Sam Rivera, Noor Haddad, Leo Marsh',
    )
    expect([...(group?.children ?? [])].map((el) => el.textContent)).toEqual([
      'KI',
      'SR',
      '+2',
    ])
  })
})

describe('Text', () => {
  it('formats bold, italic, code and a web link, and nothing else', async () => {
    await render(
      one('Text', {
        text: 'Closed **128 deals**, *twelve* more: `stage` in [the handbook](https://example.com/h). <b>5 * 3</b>',
      }),
    )
    expect(container.querySelector('strong')?.textContent).toBe('128 deals')
    expect(container.querySelector('em')?.textContent).toBe('twelve')
    expect(container.querySelector('.td-inline-code')?.textContent).toBe(
      'stage',
    )
    const link = container.querySelector('a.td-inline-link')
    expect(link?.getAttribute('href')).toBe('https://example.com/h')
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer')
    // Markup in the text is words, not elements.
    expect(container.querySelector('b')).toBeNull()
    expect(container.textContent).toContain('<b>5 * 3</b>')
  })

  it('writes no link for anything but a web address', async () => {
    await render(one('Text', { text: '[open](javascript:alert(1))' }))
    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toContain('[open](javascript:alert(1))')
  })
})

describe('Code', () => {
  it('draws the code as written, named by its title and language', async () => {
    const text = 'SELECT *\n  FROM data'
    await render(one('Code', { text, language: 'sql', title: 'Open deals' }))
    expect(container.querySelector('.td-code-body code')?.textContent).toBe(
      text,
    )
    expect(container.querySelector('.td-code-title')?.textContent).toBe(
      'Open deals',
    )
    expect(container.querySelector('.td-code-language')?.textContent).toBe(
      'sql',
    )
    expect(container.querySelector('button[aria-label="Copy"]')).not.toBeNull()
    // The scrolling region is reachable by keyboard, and named.
    const body = container.querySelector('.td-code-body')
    expect(body?.getAttribute('tabindex')).toBe('0')
    expect(body?.getAttribute('aria-label')).toBe('Open deals')
  })

  it('names itself by its language when it has no title', async () => {
    await render(one('Code', { text: '{}', language: 'json' }))
    expect(container.querySelector('.td-code-title')?.textContent).toBe('json')
    expect(container.querySelector('.td-code-language')).toBeNull()
  })
})

describe('Delta and the changes of a Metric', () => {
  const amounts = () =>
    [...container.querySelectorAll('.td-delta-amount')].map((el) => [
      el.getAttribute('data-direction'),
      el.getAttribute('data-good'),
    ])

  it('says which way it went, and marks a fall that is the good news', async () => {
    await render(
      one('Delta', { value: '-12%', label: 'cost per lead', good: 'down' }),
    )
    expect(amounts()).toEqual([['down', 'down']])
    // Still announced as a decrease: the colour is the news, not the direction.
    expect(container.querySelector('.sr-only')?.textContent).toBe('Decrease: ')
    expect(container.querySelector('.td-delta-label')?.textContent).toBe(
      'cost per lead',
    )
  })

  it('draws a metric with its one change, its several, and its history', async () => {
    await render(
      one('Metric', {
        label: 'Churn',
        value: 0.021,
        format: 'percent',
        // Written beside `deltas`, which stand in its place: not drawn.
        delta: '+1',
        deltas: [
          { value: '-0.4 pts', label: 'vs last month', good: 'down' },
          { value: '+0.2 pts', label: 'vs target' },
        ],
        spark: [3, 2.6, 2.4, 2.1],
      }),
    )
    expect(amounts()).toEqual([
      ['down', 'down'],
      ['up', null],
    ])
    const spark = container.querySelector('.td-metric .td-spark-line')
    expect(spark?.getAttribute('aria-label')).toBe(
      'Churn over the last 4 points',
    )
  })

  it('draws no line for a history of one point', async () => {
    await render(one('Metric', { value: 4, spark: [4] }))
    expect(container.querySelector('.td-spark')).toBeNull()
  })
})

describe('Heatmap', () => {
  const data = [
    { Day: 'Mon', Part: 'Morning', Replies: 10 },
    { Day: 'Tue', Part: 'Morning', Replies: 30 },
    { Day: 'Mon', Part: 'Evening', Replies: 20 },
  ]
  const heat = (cell: Element) =>
    (cell as HTMLElement).style.getPropertyValue('--td-heat')

  it('is a table with real headers, shaded from the lowest to the highest', async () => {
    await render(
      one('Heatmap', { data, x: 'Day', y: 'Part', value: 'Replies' }),
    )
    expect(
      [...container.querySelectorAll('thead th')].map((th) => th.textContent),
    ).toEqual(['Part', 'Mon', 'Tue'])
    expect(
      [...container.querySelectorAll('tbody th')].map((th) => [
        th.textContent,
        th.getAttribute('scope'),
      ]),
    ).toEqual([
      ['Morning', 'row'],
      ['Evening', 'row'],
    ])
    const cells = [...container.querySelectorAll('tbody td')]
    expect(cells.map((td) => td.textContent)).toEqual(['10', '30', '20', 'No value'])
    expect(cells.slice(0, 3).map(heat)).toEqual(['6%', '58%', '32%'])
    // A cell the data never named is marked empty, not shaded as a zero.
    expect(cells[3].hasAttribute('data-empty')).toBe(true)
    expect(heat(cells[3])).toBe('')
  })

  it('keeps every number readable when it shows the shading alone', async () => {
    await render(
      one('Heatmap', {
        data,
        x: 'Day',
        y: 'Part',
        value: 'Replies',
        suffix: ' sent',
        hideValues: true,
      }),
    )
    const first = container.querySelector('tbody td')
    expect(first?.getAttribute('title')).toBe('Morning, Mon: 10 sent')
    expect(first?.querySelector('.sr-only')?.textContent).toBe('10 sent')
    expect(container.querySelector('.td-heatmap-range')?.textContent).toBe(
      '10 sent30 sent',
    )
  })

  it('shades every cell alike when the numbers are all the same', async () => {
    await render(
      one('Heatmap', {
        data: data.map((row) => ({ ...row, Replies: 5 })),
        x: 'Day',
        y: 'Part',
        value: 'Replies',
      }),
    )
    expect(
      [...container.querySelectorAll('tbody td:not([data-empty])')].map(heat),
    ).toEqual(['32%', '32%', '32%'])
  })
})

describe('Chip', () => {
  it('leads with an icon or initials, and opens a web address', async () => {
    await render(
      one('Chip', {
        text: 'Order form',
        icon: 'document',
        tone: 'accent',
        url: 'https://www.example.com/a',
      }),
    )
    const chip = container.querySelector('a.td-chip')
    expect(chip?.getAttribute('href')).toBe('https://www.example.com/a')
    expect(chip?.getAttribute('rel')).toBe('noopener noreferrer')
    expect(chip?.querySelector('.td-icon')).not.toBeNull()
    // The icon carries the tone, so there is no dot as well.
    expect(chip?.querySelector('.td-chip-dot')).toBeNull()
  })

  it('names a person by initials that add nothing for a screen reader', async () => {
    await render(one('Chip', { text: 'Kim Ito', avatar: 'Kim Ito' }))
    const chip = container.querySelector('span.td-chip')
    expect(
      chip?.querySelector('.td-initials')?.getAttribute('aria-hidden'),
    ).toBe('true')
    expect(chip?.querySelector('.td-chip-text')?.textContent).toBe('Kim Ito')
  })

  it('shows a tone as a dot where it has no mark of its own', async () => {
    await render(one('Chip', { text: 'Renewal', tone: 'warning' }))
    expect(
      container.querySelector('.td-chip-dot')?.getAttribute('data-tone'),
    ).toBe('warning')
  })

  it('reads as its text in Markdown, linked when it has an address', () => {
    const { Chip } = genUiCatalog.components
    expect(Chip.markdown({ text: 'Kim Ito', avatar: 'Kim Ito' })).toBe(
      'Kim Ito',
    )
    expect(
      Chip.markdown({ text: 'Form', url: 'https://www.example.com/a(b)' }),
    ).toBe('[Form](https://www.example.com/a%28b%29)')
  })
})

describe('Image', () => {
  it('takes an uploaded file and refuses every web address', async () => {
    const issues = async (src: string) =>
      (await tree.validate(one('Image', { src, alt: 'A chart' }), genUiCatalog))
        .issues ?? []
    expect(await issues('upload:file_abc-123')).toEqual([])
    for (const src of [
      'https://example.com/a.png?leak=secret',
      'http://example.com/a.png',
      '//example.com/a.png',
      'data:image/png;base64,AAAA',
      'upload:../../etc/passwd',
      'upload:abc?x=1',
      '/api/v1/workspaces/other/uploads/abc/raw',
    ]) {
      expect((await issues(src)).length, src).toBeGreaterThan(0)
    }
  })

  it('requires a description', async () => {
    const result = await tree.validate(
      one('Image', { src: 'upload:abc', alt: '' }),
      genUiCatalog,
    )
    expect(result.issues?.[0]?.path).toEqual(['elements', 'x', 'props', 'alt'])
  })

  it('builds the address from the id alone, through the host resolver', () => {
    const resolve = (id: string) => `/uploads/${id}`
    expect(uploadSrc('upload:file_abc', resolve)).toBe('/uploads/file_abc')
    // Not a reference, or no resolver that knows it: nothing is fetched.
    expect(uploadSrc('https://example.com/a.png', resolve)).toBeNull()
    expect(uploadSrc('upload:a/../../b', resolve)).toBeNull()
    expect(uploadSrc('upload:file_abc', () => null)).toBeNull()
  })

  it('shows its description where it cannot load, and fetches nothing', async () => {
    await render(
      one('Image', {
        src: 'upload:file_abc',
        alt: 'The team at the office',
        caption: 'Kick-off',
        ratio: 'wide',
      }),
    )
    expect(container.querySelector('img')).toBeNull()
    const missing = container.querySelector('.td-image-missing')
    expect(missing?.getAttribute('role')).toBe('img')
    expect(missing?.getAttribute('aria-label')).toBe('The team at the office')
    expect(
      container.querySelector('.td-image')?.getAttribute('data-ratio'),
    ).toBe('wide')
    expect(container.querySelector('figcaption')?.textContent).toBe('Kick-off')
  })

  it('reads as a document writes an uploaded picture', () => {
    expect(
      genUiCatalog.components.Image.markdown({
        src: 'upload:file_abc',
        alt: 'Team [photo]',
        caption: 'Kick-off',
      }),
    ).toBe('![Team \\[photo\\]](upload:file_abc)\n\nKick-off')
  })
})

describe('Card, the optional parts', () => {
  it("puts a status on the title's line and a quiet line at its foot", async () => {
    await render(
      one('Card', {
        title: 'Northwind renewal',
        badge: 'At risk',
        badgeTone: 'warning',
        footer: 'Updated 12 November',
      }),
    )
    const head = container.querySelector('.td-panel-head')
    expect(head?.querySelector('.td-panel-title')?.textContent).toBe(
      'Northwind renewal',
    )
    expect(head?.querySelector('.td-tag')?.textContent).toBe('At risk')
    expect(container.querySelector('.td-panel-foot')?.textContent).toBe(
      'Updated 12 November',
    )
  })

  it('keeps a plain card as it was', async () => {
    await render(one('Card', { title: 'Pipeline' }))
    expect(container.querySelector('.td-panel-head')).toBeNull()
    expect(container.querySelector('.td-panel-foot')).toBeNull()
    expect(container.querySelector('.td-panel-media')).toBeNull()
  })

  it('heads a card with an uploaded picture, and only an uploaded one', async () => {
    await render(
      one('Card', { title: 'Site', image: 'upload:abc', imageAlt: 'The site' }),
    )
    expect(
      container
        .querySelector('.td-panel-media [role="img"]')
        ?.getAttribute('aria-label'),
    ).toBe('The site')
    const result = await tree.validate(
      one('Card', { image: 'https://example.com/a.png' }),
      genUiCatalog,
    )
    expect(result.issues?.[0]?.path).toEqual([
      'elements',
      'x',
      'props',
      'image',
    ])
  })

  it('writes its picture, status and foot into Markdown', () => {
    expect(
      genUiCatalog.components.Card.markdown(
        {
          title: 'Renewal',
          badge: 'At risk',
          footer: 'Updated today',
          image: 'upload:abc',
          imageAlt: 'The site',
        },
        'body',
      ),
    ).toBe(
      '![The site](upload:abc)\n\n### Renewal\n\nAt risk\n\nbody\n\nUpdated today',
    )
  })
})

describe('DataTable change cells', () => {
  it('turns the colours round for a column where a fall is the good news', async () => {
    await render(
      one('DataTable', {
        rows: [
          { Metric: 'Churn', Change: -0.4, Plain: -0.4 },
          { Metric: 'Cost', Change: 2, Plain: 2 },
        ],
        cells: {
          Change: { as: 'delta', good: 'down' },
          Plain: { as: 'delta' },
        },
      }),
    )
    expect(
      [...container.querySelectorAll('.td-data-table-delta')].map((cell) => [
        cell.getAttribute('data-direction'),
        cell.getAttribute('data-good'),
      ]),
    ).toEqual([
      ['down', 'down'],
      ['down', null],
      ['up', 'down'],
      ['up', null],
    ])
  })
})

describe('an ordered list of rows', () => {
  const leads = () =>
    [...container.querySelectorAll('.td-row')].map(
      (row) => row.querySelector('.td-row-lead')?.textContent,
    )

  it('keeps a lead of 0, and numbers only the rows that lead with nothing', async () => {
    await render(
      one('List', {
        ordered: true,
        rows: [
          { title: 'Ground floor', lead: 0, value: 'Lobby' },
          { title: 'First floor', value: 'Sales' },
          { title: 'Second floor', lead: '', value: 'Support' },
        ],
      }),
    )
    expect(leads()).toEqual(['0', '2', '3'])
  })
})

describe('Funnel', () => {
  const data = [
    { Stage: 'Visited', People: 200 },
    { Stage: 'Tried', People: 50 },
    { Stage: 'Bought', People: 10 },
  ]

  it('is a table of stages, each with its number and both shares', async () => {
    await render(one('Funnel', { data, label: 'Stage', value: 'People' }))
    expect(
      [...container.querySelectorAll('tbody tr')].map((row) =>
        [...row.querySelectorAll('th, td:not([data-bar])')].map(
          (cell) => cell.textContent,
        ),
      ),
    ).toEqual([
      ['Visited', '200', '100%', ''],
      ['Tried', '50', '25%', '25%'],
      ['Bought', '10', '5%', '20%'],
    ])
    expect(
      [...container.querySelectorAll('tbody th')].map((th) =>
        th.getAttribute('scope'),
      ),
    ).toEqual(['row', 'row', 'row'])
  })

  it('draws each bar as wide as its share of the widest stage', async () => {
    await render(one('Funnel', { data, label: 'Stage', value: 'People' }))
    const bars = [...container.querySelectorAll('td[data-bar] i')]
    expect(bars.map((bar) => (bar as HTMLElement).style.width)).toEqual([
      '100%',
      '25%',
      '5%',
    ])
    // The bar repeats a number the row already says in words.
    expect(
      container.querySelector('td[data-bar]')?.getAttribute('aria-hidden'),
    ).toBe('true')
  })

  it('draws nothing where no row is a stage', async () => {
    await render(
      one('Funnel', {
        data: [{ Stage: 'Visited', People: 'many' }],
        label: 'Stage',
        value: 'People',
      }),
    )
    expect(container.querySelector('.td-funnel')).toBeNull()
  })
})

describe('Distribution as a box plot', () => {
  const data = [
    ...[10, 20, 30, 40, 50].map((Days) => ({ Segment: 'Small', Days })),
    ...[60, 70, 80, 90, 110].map((Days) => ({ Segment: 'Large', Days })),
  ]
  const left = (el: Element | null) => (el as HTMLElement | null)?.style.left

  it('draws one box per group on a scale they share', async () => {
    await render(
      one('Distribution', {
        kind: 'box',
        data,
        value: 'Days',
        groupBy: 'Segment',
      }),
    )
    expect(
      [...container.querySelectorAll('.td-box-name')].map(
        (name) => name.textContent,
      ),
    ).toEqual(['Small', 'Large'])
    const [small, large] = [...container.querySelectorAll('.td-box-track')]
    // 10 to 110 is the whole scale: the first box's median sits a fifth in.
    expect(left(small.querySelector('[data-part="median"]'))).toBe('20%')
    expect(left(large.querySelector('[data-part="median"]'))).toBe('70%')
    expect(
      [...container.querySelectorAll('.td-box-scale span')].map(
        (end) => end.textContent,
      ),
    ).toEqual(['10', '60', '110'])
  })

  it('says each box in words, for a reader who cannot see it', async () => {
    await render(
      one('Distribution', {
        kind: 'box',
        data: [1, 2, 3, 4, 5, 40].map((Days) => ({ Days })),
        value: 'Days',
        suffix: ' d',
      }),
    )
    expect(container.querySelector('.td-box-track .sr-only')?.textContent).toBe(
      'Median 3.5 d, middle half 2.25 d to 4.75 d, range 1 d to 5 d, 1 outside: 40 d, 6 values',
    )
    expect(container.querySelectorAll('[data-part="outlier"]')).toHaveLength(1)
    // Without groups there is no name column.
    expect(container.querySelector('.td-box-name')).toBeNull()
    expect(
      container.querySelector('.td-box')?.hasAttribute('data-single'),
    ).toBe(true)
  })
})

describe('Heatmap, too large for a grid', () => {
  it('lists its values in a table that pages, and draws no grid of blanks', async () => {
    const side = Math.ceil(Math.sqrt(HEATMAP_GRID_LIMIT)) + 1
    const data = Array.from({ length: side }, (_, i) => ({
      Day: `d${i}`,
      Part: `p${i}`,
      Replies: i,
    }))
    await render(
      one('Heatmap', { data, x: 'Day', y: 'Part', value: 'Replies' }),
    )
    expect(container.querySelector('.td-heatmap-scroll')).toBeNull()
    expect(container.querySelector('.td-heatmap-note')?.textContent).toContain(
      'too large to draw as a grid',
    )
    // One page of rows, not one cell for every pair.
    const cells = container.querySelectorAll('.td-heatmap td')
    expect(cells.length).toBeGreaterThan(0)
    expect(cells.length).toBeLessThan(side * 4)
    expect(container.querySelector('.td-heatmap tbody tr')?.textContent).toBe(
      'p0d00',
    )
  })
})

describe('smoothPath', () => {
  /** Every y the curve is steered by: its points and its control points. */
  const ys = (path: string) =>
    [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((pair) => Number(pair[2]))

  it('draws a flat stretch flat, and stays between the lowest and the highest', () => {
    const path = smoothPath([
      [0, 0],
      [1, 0],
      [2, 1],
      [3, 1],
    ])
    expect(Math.min(...ys(path))).toBe(0)
    expect(Math.max(...ys(path))).toBe(1)
    // The two flat segments are steered only by their own level.
    const [, first, , last] = path.split(' C ')
    expect(ys(first)).toEqual([0, 0, 0])
    expect(ys(last)).toEqual([1, 1, 1])
  })

  it('does not swing past a peak or a dip', () => {
    const values = [3, 9, 9, 1, 1, 6, 2]
    const all = ys(smoothPath(values.map((value, i) => [i * 10, value])))
    expect(Math.min(...all)).toBeGreaterThanOrEqual(1)
    expect(Math.max(...all)).toBeLessThanOrEqual(9)
  })

  it('passes through every point, and handles one point and none', () => {
    expect(smoothPath([])).toBe('')
    expect(smoothPath([[5, 7]])).toBe('M 5,7')
    const path = smoothPath([
      [0, 2],
      [10, 8],
      [20, 4],
    ])
    expect(path.startsWith('M 0,2 C ')).toBe(true)
    expect(path).toContain(' 10,8 C ')
    expect(path.endsWith(' 20,4')).toBe(true)
  })
})
