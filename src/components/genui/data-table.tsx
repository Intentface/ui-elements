import * as React from 'react'
import {
  ArrowUpRight,
  CaretDown,
  CaretRight,
  CaretUp,
  MagnifyingGlass,
} from '@/components/icons'
import { Popover } from '@base-ui/react/popover'
import {
  CellKind,
  DeltaGood,
  type CellStyle,
  HTTP_URL,
  rowCells,
  shapeCell,
  shapeDelta,
  tableColumns,
  Tone,
} from '@shared/lib/genui/catalog'
import { cn } from '@/lib/utils'
import {
  Input,
  Pagination,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/view'
import { scrollRegion } from '@/components/view/scroll-region'
import { ToneBadge } from './tone-badge'

const tableScroll = scrollRegion('Table, scrolls sideways')

const DEFAULT_PAGE_SIZE = 25

interface GenUiDataTableProps {
  rows: unknown[]
  columns?: string[]
  groupBy?: string
  filterBy?: string
  cells?: Record<string, CellStyle>
  search?: boolean
  sort?: boolean
  pageSize?: number
}

type SortState = { index: number; descending: boolean } | null

const cellText = (value: unknown): string =>
  value === null || value === undefined
    ? ''
    : typeof value === 'object'
      ? JSON.stringify(value)
      : String(value)

/**
 * Numbers by value, everything else as text with digits read as numbers;
 * blanks last in either direction.
 */
export function compareCells(
  a: unknown,
  b: unknown,
  descending = false,
): number {
  const aBlank = a === null || a === undefined || a === ''
  const bBlank = b === null || b === undefined || b === ''
  if (aBlank || bBlank) return aBlank === bBlank ? 0 : aBlank ? 1 : -1
  const order =
    typeof a === 'number' && typeof b === 'number'
      ? a - b
      : cellText(a).localeCompare(cellText(b), undefined, { numeric: true })
  return descending ? -order : order
}

export interface RowGroup<T> {
  /** The shared value as text; '' for rows with none. */
  label: string
  rows: T[]
}

/**
 * Rows gathered under the value each has for the group column. Groups keep
 * the order their first row arrives in, and rows keep theirs within a group.
 */
export function groupRows<T>(
  rows: readonly T[],
  valueOf: (row: T) => unknown,
): RowGroup<T>[] {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const label = cellText(valueOf(row))
    const group = groups.get(label)
    if (group) group.push(row)
    else groups.set(label, [row])
  }
  return [...groups].map(([label, groupedRows]) => ({
    label,
    rows: groupedRows,
  }))
}

/**
 * A cell that carries a note: where its value comes from, or how it was
 * worked out. Pointing at it, focusing it or tapping it opens the note.
 *
 * The popup is portalled into a layer in the table's own root: outside the
 * sideways scroll, so it is not clipped, and still inside the view's theme
 * scope, so it reads the same `--td-*` tokens as the table (the document
 * body would not). The layer is out of the table's flow, so a note opening
 * moves nothing.
 */
function CellNote({
  note,
  container,
  children,
}: {
  note: string
  container: React.RefObject<HTMLElement | null>
  children: React.ReactNode
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        // Long enough that running the pointer down a column opens nothing.
        delay={150}
        // Time to move from the cell into the note, to select its text.
        closeDelay={120}
        nativeButton={false}
        render={<span className="td-data-table-note" />}
      >
        {children}
      </Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Positioner
          side="top"
          align="center"
          sideOffset={6}
          collisionPadding={8}
          className="td-data-table-note-positioner"
        >
          <Popover.Popup className="td-data-table-note-popup">
            {note}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/**
 * One cell as its column says to draw it. Sorting and search read the value
 * underneath, so a delta sorts as the number it is and a badge as its text.
 */
function renderCell(
  value: unknown,
  style: CellStyle | undefined,
  /** Another column of the same row, for `toneBy`, `urlBy` and `noteBy`. */
  read: (key: string) => unknown,
  noteContainer: React.RefObject<HTMLElement | null>,
) {
  const label = cellText(value)
  if (!style || label === '') return label
  const drawn = drawCell(value, label, style, read)
  const note = style.noteBy ? cellText(read(style.noteBy)).trim() : ''
  return note ? (
    <CellNote note={note} container={noteContainer}>
      {drawn}
    </CellNote>
  ) : (
    drawn
  )
}

function drawCell(
  value: unknown,
  label: string,
  style: CellStyle,
  read: (key: string) => unknown,
) {
  const named = style.toneBy ? read(style.toneBy) : undefined
  const tone = style.toneBy
    ? TONES.find((known) => known === named)
    : style.tones?.[label]

  if (style.as === CellKind.Delta && typeof value === 'number') {
    return (
      <span
        className="td-data-table-delta"
        data-direction={value > 0 ? 'up' : value < 0 ? 'down' : undefined}
        data-good={style.good === DeltaGood.Down ? DeltaGood.Down : undefined}
      >
        {shapeDelta(value, style)}
      </span>
    )
  }
  if (style.as === CellKind.Badge) {
    return <ToneBadge tone={tone}>{shapeCell(value, style)}</ToneBadge>
  }
  if (style.as === CellKind.Link) {
    const url = cellText(style.urlBy ? read(style.urlBy) : value)
    // Web addresses only, checked here because this line writes the href.
    if (HTTP_URL.test(url)) {
      return (
        <a
          className="td-data-table-link"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {shapeCell(value, style)}
          <ArrowUpRight size={10} weight="bold" aria-hidden="true" />
        </a>
      )
    }
  }
  return tone && tone !== Tone.Neutral ? (
    <span data-tone={tone}>{shapeCell(value, style)}</span>
  ) : (
    shapeCell(value, style)
  )
}

const TONES: readonly Tone[] = Object.values(Tone)

/** The filter chip that shows every row. */
const ALL = 'all'

/**
 * Rows the reader can search, sort, and either page or fold by group. All of
 * it is local state: the view's data is fixed once resolved, so nothing here
 * goes back to the server.
 */
export function GenUiDataTable({
  rows,
  columns,
  groupBy,
  filterBy,
  cells: cellStyles,
  search = false,
  sort = true,
  pageSize = DEFAULT_PAGE_SIZE,
}: GenUiDataTableProps) {
  const [query, setQuery] = React.useState('')
  const [picked, setPicked] = React.useState<string>()
  const [sortState, setSortState] = React.useState<SortState>(null)
  const [page, setPage] = React.useState(1)
  const [closed, setClosed] = React.useState<ReadonlySet<string>>(new Set())
  // Groups the reader has folded at least once: their rows settle in when
  // they come back, where a table that is just opening draws still.
  const [touched, setTouched] = React.useState<ReadonlySet<string>>(new Set())

  // Which columns are read and which are drawn is the catalog's to say, so
  // the Markdown copy of a table has the columns the reader sees here.
  const { allKeys, shown } = React.useMemo(
    () => tableColumns(rows, { columns, groupBy, filterBy, cells: cellStyles }),
    [rows, columns, groupBy, filterBy, cellStyles],
  )
  // Where cells' notes are portalled. Not the table's root itself: the root
  // is a flex column with a gap, so a portal appended to it becomes one more
  // row and opening a note pushes everything under the table down.
  const noteLayerRef = React.useRef<HTMLDivElement>(null)
  const groupIndex = groupBy ? allKeys.indexOf(groupBy) : -1
  const filterIndex = filterBy ? allKeys.indexOf(filterBy) : -1
  const cells = React.useMemo(
    () => rows.map((row) => rowCells(row, allKeys)),
    [rows, allKeys],
  )
  // One chip per value of the filter column, in the order the data has them.
  const filters = React.useMemo(
    () =>
      filterIndex === -1
        ? []
        : [...new Set(cells.map((row) => cellText(row[filterIndex])))].filter(
            Boolean,
          ),
    [cells, filterIndex],
  )
  // A pick holds while the data still has that value.
  const filter =
    picked !== undefined && filters.includes(picked) ? picked : undefined
  // A column of numbers aligns right, header included, so digits line up.
  const numeric = React.useMemo(
    () =>
      allKeys.map((_, i) => {
        const present = cells.filter((row) => row[i] !== null && row[i] !== '')
        return (
          present.length > 0 &&
          present.every((row) => typeof row[i] === 'number')
        )
      }),
    [allKeys, cells],
  )

  const visible = React.useMemo(() => {
    const needle = query.trim().toLowerCase()
    // Search reads what the reader can see: the shown columns and the group.
    const searched = groupIndex === -1 ? shown : [...shown, groupIndex]
    const matched = cells.filter(
      (row) =>
        (filter === undefined || cellText(row[filterIndex]) === filter) &&
        (!needle ||
          searched.some((i) =>
            cellText(row[i]).toLowerCase().includes(needle),
          )),
    )
    if (!sortState) return matched
    const { index, descending } = sortState
    return [...matched].sort((a, b) =>
      compareCells(a[index], b[index], descending),
    )
  }, [cells, query, sortState, filter, filterIndex, shown, groupIndex])

  const grouped = groupIndex !== -1
  // Groups hold the order the data gave them, whatever the sort: sorting by a
  // column reorders rows inside each group, it does not shuffle the headings.
  const groupOrder = React.useMemo(
    () =>
      grouped
        ? groupRows(cells, (row) => row[groupIndex]).map((g) => g.label)
        : [],
    [grouped, cells, groupIndex],
  )
  const groups = React.useMemo(
    () =>
      grouped
        ? groupRows(visible, (row) => row[groupIndex]).sort(
            (a, b) => groupOrder.indexOf(a.label) - groupOrder.indexOf(b.label),
          )
        : [],
    [grouped, visible, groupIndex, groupOrder],
  )

  const size = Math.max(1, Math.round(pageSize))
  const totalPages = grouped ? 1 : Math.max(1, Math.ceil(visible.length / size))
  const currentPage = Math.min(page, totalPages)
  const pageRows = grouped
    ? visible
    : visible.slice((currentPage - 1) * size, currentPage * size)

  const toggleSort = (index: number) => {
    setSortState((prev) =>
      prev?.index !== index
        ? { index, descending: false }
        : prev.descending
          ? null
          : { index, descending: true },
    )
    setPage(1)
  }

  const toggleGroup = (label: string) => {
    setClosed((prev) => {
      const next = new Set(prev)
      if (!next.delete(label)) next.add(label)
      return next
    })
    setTouched((prev) => (prev.has(label) ? prev : new Set(prev).add(label)))
  }

  const renderRow = (row: unknown[], rowIndex: number) => (
    <tr key={rowIndex}>
      {shown.map((i) => (
        <td key={allKeys[i]} data-numeric={numeric[i] || undefined}>
          {renderCell(
            row[i],
            cellStyles?.[allKeys[i]],
            (key) => row[allKeys.indexOf(key)],
            noteLayerRef,
          )}
        </td>
      ))}
    </tr>
  )

  return (
    <div className="td-data-table">
      <div className="td-data-table-notes" ref={noteLayerRef} />
      {(search || filters.length > 0) && (
        <div className="td-data-table-toolbar">
          {filters.length > 0 ? (
            // The Tabs widget for its sliding indicator; values are prefixed
            // so a data value of "all" cannot collide with the All chip.
            <Tabs
              value={filter === undefined ? ALL : `v:${filter}`}
              onValueChange={(value) => {
                setPicked(value === ALL ? undefined : value.slice(2))
                setPage(1)
              }}
            >
              <TabsList aria-label={`Filter by ${filterBy}`}>
                <TabsTrigger value={ALL}>All</TabsTrigger>
                {filters.map((value) => (
                  <TabsTrigger key={value} value={`v:${value}`}>
                    {value}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          ) : (
            // A status: the count after a search is said as it changes.
            <span className="td-data-table-count" role="status">
              {query.trim()
                ? `${visible.length} of ${cells.length} rows`
                : `${cells.length} ${cells.length === 1 ? 'row' : 'rows'}`}
            </span>
          )}
          {search && (
            <div className="relative w-56 max-w-full">
              <MagnifyingGlass
                size={14}
                aria-hidden="true"
                className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-2.5 text-(--td-text-muted)"
              />
              {/* Inline, not `pl-8`: the widget CSS sits in `td-base`, which
                outranks Tailwind's utilities, so its own padding would win. */}
              <Input
                type="search"
                value={query}
                placeholder="Search"
                aria-label="Search rows"
                style={{ paddingLeft: '2rem' }}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
              />
            </div>
          )}
        </div>
      )}
      {/* A table wider than its place scrolls sideways under a fade on the
          edge that has more (the app's scroll-fade: scroll-driven, so a table
          that fits has none). */}
      <div className="td-data-table-scroll scroll-fade-x" ref={tableScroll}>
        <table>
          <thead>
            <tr>
              {shown.map((index) => {
                const key = allKeys[index]
                const sorted = sortState?.index === index ? sortState : null
                return (
                  <th
                    key={key}
                    scope="col"
                    data-numeric={numeric[index] || undefined}
                    aria-sort={
                      sorted
                        ? sorted.descending
                          ? 'descending'
                          : 'ascending'
                        : undefined
                    }
                  >
                    {sort ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(index)}
                        className="td-data-table-sort"
                      >
                        {key}
                        <span
                          aria-hidden="true"
                          className="td-data-table-sort-mark"
                          data-sorted={sorted ? true : undefined}
                        >
                          {sorted?.descending ? (
                            <CaretDown size={10} weight="bold" />
                          ) : (
                            <CaretUp size={10} weight="bold" />
                          )}
                        </span>
                      </button>
                    ) : (
                      key
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          {grouped ? (
            groups.map((group) => {
              const open = !closed.has(group.label)
              return (
                <tbody
                  key={group.label}
                  data-open={open}
                  data-touched={touched.has(group.label) || undefined}
                >
                  <tr className="td-data-table-group">
                    <th colSpan={Math.max(1, shown.length)} scope="rowgroup">
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => toggleGroup(group.label)}
                      >
                        <CaretRight
                          size={10}
                          weight="bold"
                          aria-hidden="true"
                          className="td-data-table-group-caret"
                        />
                        <span className={cn(!group.label && 'italic')}>
                          {group.label || 'None'}
                        </span>
                        <span className="td-data-table-group-count">
                          {group.rows.length}
                          <span className="sr-only">
                            {group.rows.length === 1 ? ' row' : ' rows'}
                          </span>
                        </span>
                      </button>
                    </th>
                  </tr>
                  {open && group.rows.map(renderRow)}
                </tbody>
              )
            })
          ) : (
            <tbody>{pageRows.map(renderRow)}</tbody>
          )}
        </table>
      </div>
      {visible.length === 0 && (
        <p className="td-data-table-empty" role="status">
          {query ? 'No matching rows.' : 'No rows.'}
        </p>
      )}
      {totalPages > 1 && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      )}
    </div>
  )
}
