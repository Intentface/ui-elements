import type { ReactNode } from 'react'

/**
 * Filters as data: a list of conditions over named fields, and the function
 * that applies them. Nothing here draws; `FilterBar` edits the list, and the
 * list is plain data an app can keep in a URL or hand to a server instead of
 * applying it here.
 */
export const FilterKind = {
  /** One or more of a closed set of options. */
  Choice: 'choice',
  /** Text the value contains. */
  Text: 'text',
  /** Yes or no. */
  Flag: 'flag',
} as const
export type FilterKind = (typeof FilterKind)[keyof typeof FilterKind]

export interface FilterOption {
  value: string
  label: string
}

export interface FilterField<Row> {
  id: string
  label: string
  kind: FilterKind
  icon?: ReactNode
  /** The options of a `choice` field. */
  options?: readonly FilterOption[]
  /** What the field reads from a row. */
  value: (row: Row) => string | boolean | null | undefined
}

export interface Filter {
  field: string
  /** Inverts the condition: "is not", "does not contain". */
  not?: boolean
  /** Options for a choice, text for a text field, yes or no for a flag. */
  value: string[] | string | boolean
}

/** What a field's filter starts as when the reader adds it. */
export function emptyFilter(field: Pick<FilterField<never>, 'id' | 'kind'>): Filter {
  if (field.kind === FilterKind.Choice) return { field: field.id, value: [] }
  if (field.kind === FilterKind.Text) return { field: field.id, value: '' }
  return { field: field.id, value: true }
}

/** A filter with nothing picked or typed yet narrows nothing. */
export function isFilterSet(filter: Filter): boolean {
  if (typeof filter.value === 'boolean') return true
  return filter.value.length > 0
}

function matches<Row>(row: Row, filter: Filter, field: FilterField<Row>): boolean {
  const actual = field.value(row)
  if (Array.isArray(filter.value)) return filter.value.includes(String(actual ?? ''))
  if (typeof filter.value === 'boolean') return Boolean(actual) === filter.value
  return String(actual ?? '')
    .toLowerCase()
    .includes(filter.value.trim().toLowerCase())
}

/** The rows every filter lets through. A filter on an unknown field is skipped. */
export function applyFilters<Row>(
  rows: readonly Row[],
  filters: readonly Filter[],
  fields: readonly FilterField<Row>[],
): Row[] {
  const active = filters.flatMap((filter) => {
    const field = fields.find((candidate) => candidate.id === filter.field)
    return field && isFilterSet(filter) ? [{ filter, field }] : []
  })
  return rows.filter((row) =>
    active.every(({ filter, field }) => matches(row, filter, field) !== Boolean(filter.not)),
  )
}

/** A filter in words: its operator and its value, as its chip shows them. */
export function describeFilter(
  filter: Filter,
  field: Pick<FilterField<never>, 'kind' | 'options'>,
): { operator: string; value: string } {
  if (Array.isArray(filter.value)) {
    const labels = filter.value.map(
      (value) => field.options?.find((option) => option.value === value)?.label ?? value,
    )
    const several = labels.length > 1
    return {
      operator: filter.not ? (several ? 'is none of' : 'is not') : several ? 'is any of' : 'is',
      value:
        labels.length === 0 ? 'Select' : labels.length > 2 ? `${labels.length} selected` : labels.join(', '),
    }
  }
  if (typeof filter.value === 'boolean') {
    return { operator: filter.not ? 'is not' : 'is', value: filter.value ? 'Yes' : 'No' }
  }
  return {
    operator: filter.not ? 'does not contain' : 'contains',
    value: filter.value === '' ? 'Type' : filter.value,
  }
}
