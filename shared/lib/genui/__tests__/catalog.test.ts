import { bindings, markdown, tree } from '@intentface/ui/generative'
import { describe, expect, it } from 'vitest'
import {
  CellKind,
  ChatPlatform,
  genUiCatalog,
  HEATMAP_GRID_LIMIT,
  heatmapGrid,
  metricChanges,
  rowCells,
  rowKeys,
  SparkKind,
} from '../catalog'

/** The plan's example: a Metric and a DataTable bound to a data script's steps. */
const pipeline = {
  v: 1,
  description: 'Open deals by stage',
  data: {
    script:
      "const result = await workspace.queryTable({ table: 'crm/deals', sql: 'SELECT company, stage FROM data' })\nconst deals = result.rows\nconst count = result.rowCount",
  },
  root: 'card',
  elements: {
    card: {
      type: 'Card',
      props: { title: 'Pipeline' },
      children: ['total', 'table'],
    },
    total: {
      type: 'Metric',
      props: { label: 'Deals', value: { $data: 'count' } },
    },
    table: {
      type: 'DataTable',
      props: {
        rows: { $data: 'deals' },
        columns: ['company', 'stage'],
        search: true,
      },
    },
  },
}

describe('genUiCatalog', () => {
  it('accepts a view whose data props are bindings, beside its other keys', async () => {
    const result = await tree.validate(pipeline, genUiCatalog)
    expect(result.issues).toBeUndefined()
    expect(bindings.find(result.value!)).toEqual([
      { $data: 'count', id: 'total', prop: 'value' },
      { $data: 'deals', id: 'table', prop: 'rows' },
    ])
  })

  it('names the prop and the element when props are wrong', async () => {
    const result = await tree.validate(
      {
        root: 'b',
        elements: { b: { type: 'Badge', props: { text: 'x', tone: 'pink' } } },
      },
      genUiCatalog,
    )
    expect(result.issues?.map((i) => i.path.join('.'))).toEqual([
      'elements.b.props.tone',
    ])
  })

  it('refuses a binding on a prop the component does not bind', async () => {
    const result = await tree.validate(
      {
        root: 'h',
        elements: { h: { type: 'Heading', props: { text: { $data: 'x' } } } },
      },
      genUiCatalog,
    )
    expect(result.issues?.[0]?.code).toBe('invalid_props')
  })

  it('refuses children on a leaf and an unknown component', async () => {
    const result = await tree.validate(
      {
        root: 's',
        elements: {
          s: { type: 'Stack', props: {}, children: ['t', 'x'] },
          t: { type: 'Text', props: { text: 'hi' }, children: ['x'] },
          x: { type: 'Iframe', props: {} },
        },
      },
      genUiCatalog,
    )
    const codes = result.issues?.map((i) => i.code)
    expect(codes).toContain('unexpected_children')
    expect(codes).toContain('unknown_type')
  })

  it('enforces the node limit', async () => {
    const children = Array.from({ length: 24 }, (_, i) => `t${i}`)
    const elements: Record<string, unknown> = {
      root: { type: 'Stack', props: {}, children },
    }
    for (let g = 0; g < 2; g++) {
      for (const id of children) {
        elements[`${id}-${g}`] = { type: 'Divider', props: {} }
      }
    }
    for (const id of children) elements[id] = { type: 'Divider', props: {} }
    const result = await tree.validate({ root: 'root', elements }, genUiCatalog)
    expect(result.issues?.map((i) => i.code)).toContain('too_many_nodes')
  })

  it('reads a resolved view as Markdown', async () => {
    const valid = await tree.validate(pipeline, genUiCatalog)
    const resolved = await bindings.resolve(
      valid.value!,
      genUiCatalog,
      (b) =>
        b.$data === 'count'
          ? 2
          : [
              { company: 'Acme | Co', stage: 'open' },
              { company: 'Globex', stage: 'won' },
            ],
    )
    expect(resolved.issues).toBeUndefined()
    expect(markdown.tree(resolved.value!, genUiCatalog)).toBe(
      [
        '### Pipeline',
        'Deals: 2',
        '| company | stage |\n| --- | --- |\n| Acme \\| Co | open |\n| Globex | won |',
      ].join('\n\n'),
    )
  })

  it('keeps grouped array rows aligned with their reordered Markdown headers', () => {
    const props = {
      rows: [['Acme', 300, 'Open']],
      columns: ['company', 'amount', 'stage'],
      groupBy: 'stage',
    }
    expect(genUiCatalog.components.DataTable.markdown(props)).toBe(
      '| stage | company | amount |\n| --- | --- | --- |\n| Open | Acme | 300 |',
    )
    expect(
      genUiCatalog.components.DataTable.markdown({
        ...props,
        rows: [{ company: 'Acme', amount: 300, stage: 'Open' }],
      }),
    ).toBe(
      '| stage | company | amount |\n| --- | --- | --- |\n| Open | Acme | 300 |',
    )
  })

  // Literal text is escaped (`\\~`, `\\+`), so it reads as written.
  it('writes a table as Markdown the way it is drawn', () => {
    const table = genUiCatalog.components.DataTable.markdown({
      rows: [
        {
          name: 'Acme',
          site: 'https://acme.example/a(b)|c',
          change: -4,
          share: 12,
          tone: 'danger',
          why: 'Two deals\nslipped.',
        },
        { name: 'Globex', site: 'not a link', change: 3, share: 7, why: '' },
        { name: 'Initech', site: '', change: 0, share: 5, why: 'Two deals\nslipped.' },
      ],
      cells: {
        name: { as: CellKind.Link, urlBy: 'site', toneBy: 'tone' },
        change: { as: CellKind.Delta, suffix: ' pts', noteBy: 'why' },
        share: { prefix: '~', suffix: '%' },
      },
    })
    expect(table).toBe(
      [
        '| name | change | share |',
        '| --- | --- | --- |',
        '| [Acme](https://acme.example/a%28b%29%7Cc) | −4 pts¹ | \\~12% |',
        '| Globex | \\+3 pts | \\~7% |',
        '| Initech | 0 pts¹ | \\~5% |',
        '',
        '1. Two deals slipped.',
      ].join('\n'),
    )
  })

  it('gives every component that draws something a Markdown form', () => {
    const missing = Object.entries(genUiCatalog.components)
      .filter(
        ([, component]) =>
          !('markdown' in component) &&
          !('container' in component && component.container),
      )
      .map(([name]) => name)
    expect(missing).toEqual([])
  })

  it('retains a group key omitted from the visible columns in Markdown', () => {
    const props = {
      columns: ['company', 'amount'],
      groupBy: 'stage',
    }
    for (const rows of [
      [['Acme', 300, 'Open']],
      [{ company: 'Acme', amount: 300, stage: 'Open' }],
    ]) {
      expect(
        genUiCatalog.components.DataTable.markdown({ ...props, rows }),
      ).toBe(
        '| stage | company | amount |\n| --- | --- | --- |\n| Open | Acme | 300 |',
      )
    }
  })

  it.each([
    [-3, '\\-3'],
    ['+4%', '\\+4%'],
    [0, '0'],
  ] as const)('includes the original metric delta %s in Markdown', (delta, copied) => {
    expect(
      genUiCatalog.components.Metric.markdown({
        label: 'Revenue',
        value: 1200,
        prefix: '€',
        suffix: '/mo',
        format: 'compact',
        delta,
        note: 'vs last month',
      }),
    ).toBe(`Revenue: €1200/mo (${copied}) (vs last month)`)
  })

  it('rejects negative bar spark values at the value that cannot be drawn', async () => {
    const result = await tree.validate(
      {
        root: 'spark',
        elements: {
          spark: {
            type: 'Spark',
            props: { kind: SparkKind.Bars, values: [2, -1, 0] },
          },
        },
      },
      genUiCatalog,
    )
    expect(result.issues?.map((issue) => issue.path.join('.'))).toEqual([
      'elements.spark.props.values.1',
    ])
  })

  it('accepts nonnegative bar spark values including zero', async () => {
    const result = await tree.validate(
      {
        root: 'spark',
        elements: {
          spark: {
            type: 'Spark',
            props: { kind: SparkKind.Bars, values: [2, 1, 0] },
          },
        },
      },
      genUiCatalog,
    )
    expect(result.issues).toBeUndefined()
  })

  it.each([
    SparkKind.Line,
    SparkKind.Dots,
  ])('keeps negative %s spark values valid', async (kind) => {
    const result = await tree.validate(
      {
        root: 'spark',
        elements: {
          spark: { type: 'Spark', props: { kind, values: [-2, 0, 3] } },
        },
      },
      genUiCatalog,
    )
    expect(result.issues).toBeUndefined()
  })

  it.each([
    SparkKind.Bars,
    SparkKind.Line,
    SparkKind.Dots,
  ])('revalidates bound %s spark values', async (kind) => {
    const checked = await tree.validate(
      {
        root: 'spark',
        elements: {
          spark: { type: 'Spark', props: { kind, values: { $data: 'trend' } } },
        },
      },
      genUiCatalog,
    )
    expect(checked.issues).toBeUndefined()
    const resolved = await bindings.resolve(
      checked.value!,
      genUiCatalog,
      () => [-2, 0, 3],
    )
    if (kind === SparkKind.Bars) {
      expect(resolved.issues?.map((issue) => issue.path.join('.'))).toEqual([
        'elements.spark.props.values.0',
      ])
    } else {
      expect(resolved.issues).toBeUndefined()
      expect(resolved.value?.elements.spark.props).toMatchObject({
        values: [-2, 0, 3],
      })
    }
  })
})

describe('content and data components as Markdown', () => {
  const { components } = genUiCatalog

  it('writes the subject of a chat message only where the platform shows one', () => {
    const message = { author: 'Ada', subject: 'Release', text: 'Shipped.' }
    expect(
      components.ChatMessage.markdown({
        ...message,
        platform: ChatPlatform.Slack,
      }),
    ).not.toContain('Release')
    expect(
      components.ChatMessage.markdown({
        ...message,
        platform: ChatPlatform.Teams,
      }),
    ).toContain('**Release**')
  })

  it('keeps the formatting of a Text and escapes the rest', () => {
    expect(
      components.Text.markdown({ text: 'Won **12** of 5 * 3, see <b>' }),
    ).toBe('Won **12** of 5 \\* 3, see \\<b\\>')
  })

  it('writes code in a fence longer than any run of backticks it holds', () => {
    expect(
      components.Code.markdown({
        title: 'Query',
        language: 'sql',
        text: 'SELECT 1',
      }),
    ).toBe('**Query**\n\n```sql\nSELECT 1\n```')
    expect(components.Code.markdown({ text: 'a ``` b' })).toBe(
      '````\na ``` b\n````',
    )
  })

  it('refuses a language that could end the fence line', async () => {
    const result = await tree.validate(
      {
        root: 'c',
        elements: {
          c: { type: 'Code', props: { text: 'x', language: 'sql\n# Title' } },
        },
      },
      genUiCatalog,
    )
    expect(result.issues?.[0]?.path).toEqual([
      'elements',
      'c',
      'props',
      'language',
    ])
  })

  it('writes every change of a metric, each with what it is against', () => {
    expect(
      components.Metric.markdown({
        label: 'Churn',
        value: '2.1%',
        deltas: [
          { value: '-0.4 pts', label: 'vs last month', good: 'down' },
          { value: '+0.2 pts', label: 'vs target' },
        ],
        spark: [3, 2, 2],
      }),
    // A leading sign or "2." would open a list in Markdown, so each is
    // escaped; it reads the same once rendered.
    ).toBe(
      'Churn: 2\\.1% (\\-0.4 pts vs last month, \\+0.2 pts vs target)',
    )
    expect(components.Delta.markdown({ value: 8, label: 'vs plan' })).toBe(
      '8 vs plan',
    )
  })

  it('takes at most three changes on a metric', async () => {
    const result = await tree.validate(
      {
        root: 'm',
        elements: {
          m: {
            type: 'Metric',
            props: {
              value: 1,
              deltas: [1, 2, 3, 4].map((value) => ({ value })),
            },
          },
        },
      },
      genUiCatalog,
    )
    expect(result.issues?.[0]?.path).toEqual([
      'elements',
      'm',
      'props',
      'deltas',
    ])
  })

  it('writes a scatter as the columns it reads, the name first', () => {
    expect(
      components.Scatter.markdown({
        data: [{ Deal: 'A', Days: 10, Value: 5, Other: 'x' }],
        x: 'Days',
        y: 'Value',
        labelBy: 'Deal',
      }),
    ).toBe('| Deal | Days | Value |\n| --- | --- | --- |\n| A | 10 | 5 |')
  })

  const cells = [
    { Day: 'Mon', Part: 'Morning', Replies: 12 },
    { Day: 'Tue', Part: 'Morning', Replies: 18 },
    { Day: 'Mon', Part: 'Evening', Replies: 6 },
  ]

  it('lays a heatmap out as the grid it draws, a missing cell left empty', () => {
    expect(
      components.Heatmap.markdown({
        data: cells,
        x: 'Day',
        y: 'Part',
        value: 'Replies',
        suffix: ' sent',
      }),
    ).toBe(
      '| Part | Mon | Tue |\n| --- | --- | --- |\n| Morning | 12 sent | 18 sent |\n| Evening | 6 sent |  |',
    )
  })

  it('reads a heatmap grid in first-named order, with its range', () => {
    const grid = heatmapGrid(cells, { x: 'Day', y: 'Part', value: 'Replies' })
    expect(grid.xs).toEqual(['Mon', 'Tue'])
    expect(grid.ys).toEqual(['Morning', 'Evening'])
    expect([grid.low, grid.high]).toEqual([6, 18])
    expect(grid.at('Evening', 'Tue')).toBeUndefined()
  })

  it('shows the later row where two name one cell, and skips what is not a number', () => {
    const grid = heatmapGrid(
      [
        { Day: 'Mon', Part: 'a', n: 1 },
        { Day: 'Mon', Part: 'a', n: 5 },
        { Day: 'Tue', Part: 'a', n: 'many' },
        // A row with no label for its column has no cell.
        { Day: '', Part: 'ab', n: 9 },
      ],
      { x: 'Day', y: 'Part', value: 'n' },
    )
    expect(grid.at('a', 'Mon')).toBe(5)
    expect(grid.at('a', 'Tue')).toBeUndefined()
    expect(grid.ys).toEqual(['a'])
  })

  it('keeps apart two cells whose labels join to the same text', () => {
    const grid = heatmapGrid(
      [
        { Part: 'a', Day: 'bc', n: 1 },
        { Part: 'ab', Day: 'c', n: 2 },
      ],
      { x: 'Day', y: 'Part', value: 'n' },
    )
    expect(grid.at('a', 'bc')).toBe(1)
    expect(grid.at('ab', 'c')).toBe(2)
  })

  it('lists the populated cells of a grid too large to lay out, instead of its blanks', () => {
    // Every row names its own column and its own row: all but the diagonal
    // of the grid would be blank.
    const side = Math.ceil(Math.sqrt(HEATMAP_GRID_LIMIT)) + 1
    const data = Array.from({ length: side }, (_, i) => ({
      Day: `d${i}`,
      Part: `p${i}`,
      n: i,
    }))
    const grid = heatmapGrid(data, { x: 'Day', y: 'Part', value: 'n' })
    expect(grid.dense).toBe(false)
    expect(grid.cells).toHaveLength(side)
    const lines = components.Heatmap.markdown({
      data,
      x: 'Day',
      y: 'Part',
      value: 'n',
    }).split('\n')
    expect(lines[0]).toBe('| Part | Day | n |')
    // A header, its rule, and one line for each number: none lost, no blanks.
    expect(lines).toHaveLength(side + 2)
    expect(lines[2]).toBe('| p0 | d0 | 0 |')
    expect(lines.at(-1)).toBe(`| p${side - 1} | d${side - 1} | ${side - 1} |`)
    // A grid within the limit stays a grid.
    expect(
      heatmapGrid(data.slice(0, 3), { x: 'Day', y: 'Part', value: 'n' }).dense,
    ).toBe(true)
  })

  it('shows a metric its `deltas`, and its `delta` only without them', () => {
    const several = [{ value: '+1' }, { value: '-2', label: 'vs plan' }]
    expect(metricChanges({ delta: 5, deltas: several })).toEqual(several)
    expect(metricChanges({ delta: 5, deltas: [] })).toEqual([{ value: 5 }])
    expect(metricChanges({ delta: 0 })).toEqual([{ value: 0 }])
    expect(metricChanges({})).toEqual([])
    expect(
      components.Metric.markdown({ value: 9, delta: 5, deltas: several }),
    ).toBe('9 (\\+1, \\-2 vs plan)')
  })

  it('links a row in Markdown only where the row draws a link', () => {
    const { Row } = components
    expect(Row.markdown({ title: 'A', url: 'https://example.com/a' })).toBe(
      '[A](https://example.com/a)',
    )
    // A bound row's address is data the catalog never checked.
    expect(Row.markdown({ title: 'A', url: 'javascript:alert(1)' })).toBe('A')
  })
})

describe('row helpers', () => {
  it('take object rows by key, given or from the first row', () => {
    const rows = [{ a: 1, b: 2 }, { a: 3 }]
    expect(rowKeys(rows)).toEqual(['a', 'b'])
    expect(rowCells(rows[1], ['b', 'a'])).toEqual([null, 3])
  })

  it('take picked rows by position', () => {
    expect(rowKeys([[1, 2, 3]])).toEqual(['Column 1', 'Column 2', 'Column 3'])
    expect(rowCells([1], ['x', 'y'])).toEqual([1, null])
  })
})
