import { describe, expect, it } from 'vitest'
import {
  forecastStart,
  forecastValue,
  measuredValue,
  scatterGroups,
  splitForecast,
} from '@/components/genui/chart'

const MONTHS = [
  { Month: 'Sep', Won: 16 },
  { Month: 'Oct', Won: 23 },
  { Month: 'Nov', Won: 25 },
  { Month: 'Dec', Won: 28 },
]

describe('forecastStart', () => {
  it('finds the row the forecast starts on, by its label', () => {
    expect(forecastStart(MONTHS, 'Month', 'Nov')).toBe(2)
    expect(
      forecastStart([{ Year: 2026 }, { Year: 2027 }], 'Year', '2027'),
    ).toBe(1)
  })

  it('is -1 without a forecast, and for a point the data never names', () => {
    expect(forecastStart(MONTHS, 'Month', undefined)).toBe(-1)
    expect(forecastStart(MONTHS, 'Month', 'Jan')).toBe(-1)
  })
})

describe('splitForecast', () => {
  const halves = (rows: ReturnType<typeof splitForecast>, key: string) =>
    rows.map((row) => [measuredValue(row, key), forecastValue(row, key)])

  it('splits a series where the forecast starts, joined at the last measured point', () => {
    expect(halves(splitForecast(MONTHS, ['Won'], 2), 'Won')).toEqual([
      [16, undefined],
      [23, 23],
      [undefined, 25],
      [undefined, 28],
    ])
  })

  it('leaves every column of a row as it came', () => {
    const split = splitForecast(MONTHS, ['Won'], 2)
    // The series' own column too: the halves are kept beside it, not in it.
    expect(split.map((row) => [row.Month, row.Won])).toEqual(
      MONTHS.map((row) => [row.Month, row.Won]),
    )
    expect(Object.keys(split[3])).toEqual(['Month', 'Won'])
  })

  it('keeps the labels of a chart whose x and y are the same column', () => {
    const years = [{ Year: 2024 }, { Year: 2025 }, { Year: 2026 }]
    const split = splitForecast(years, ['Year'], 2)
    expect(split.map((row) => row.Year)).toEqual([2024, 2025, 2026])
    expect(halves(split, 'Year')).toEqual([
      [2024, undefined],
      [2025, 2025],
      [undefined, 2026],
    ])
  })

  it('is not confused by a column named like a forecast', () => {
    const rows = [
      { Month: 'Sep', Won: 1, 'Won ~forecast': 100 },
      { Month: 'Oct', Won: 2, 'Won ~forecast': 200 },
    ]
    const split = splitForecast(rows, ['Won', 'Won ~forecast'], 1)
    expect(halves(split, 'Won')).toEqual([
      [1, 1],
      [undefined, 2],
    ])
    expect(halves(split, 'Won ~forecast')).toEqual([
      [100, 100],
      [undefined, 200],
    ])
  })

  it('splits a series named like something every object has', () => {
    // Parsed, as rows arrive: that is how a row comes to own "__proto__".
    const rows: Record<string, unknown>[] = JSON.parse(
      '[{"constructor":1,"__proto__":10},{"constructor":2,"__proto__":20},{"constructor":3,"__proto__":30}]',
    )
    const split = splitForecast(rows, ['constructor', '__proto__'], 2)
    expect(halves(split, 'constructor')).toEqual([
      [1, undefined],
      [2, 2],
      [undefined, 3],
    ])
    expect(halves(split, '__proto__')).toEqual([
      [10, undefined],
      [20, 20],
      [undefined, 30],
    ])
  })

  it('draws a chart that is all forecast as forecast only', () => {
    expect(halves(splitForecast(MONTHS, ['Won'], 0), 'Won')).toEqual(
      MONTHS.map((row) => [undefined, row.Won]),
    )
  })

  it('changes nothing for a chart without a forecast', () => {
    const rows = splitForecast(MONTHS, ['Won'], -1)
    expect(rows).toEqual(MONTHS)
    expect(halves(rows, 'Won')).toEqual(
      MONTHS.map((row) => [row.Won, undefined]),
    )
  })
})

describe('scatterGroups', () => {
  const rows = [
    { Deal: 'A', Days: 10, Value: 5, Segment: 'Small' },
    { Deal: 'B', Days: 40, Value: 90, Segment: 'Enterprise' },
    { Deal: 'C', Days: 12, Value: 7, Segment: 'Small' },
    { Deal: 'D', Days: null, Value: 3, Segment: 'Small' },
    { Deal: 'E', Days: 9, Value: '4', Segment: 'Small' },
  ]

  it('groups points in the order the data first names each group', () => {
    const groups = scatterGroups(rows, {
      x: 'Days',
      y: 'Value',
      groupBy: 'Segment',
    })
    expect(
      groups.map(([name, points]) => [name, points.map((p) => p.Deal)]),
    ).toEqual([
      ['Small', ['A', 'C']],
      ['Enterprise', ['B']],
    ])
  })

  it('leaves out a row without a number on both axes', () => {
    const [[, points]] = scatterGroups(rows, { x: 'Days', y: 'Value' })
    expect(points.map((p) => p.Deal)).toEqual(['A', 'B', 'C'])
  })
})
