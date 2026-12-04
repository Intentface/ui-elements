import {
  columnResizingFeature,
  columnSizingFeature,
  type ColumnDef,
  createSortedRowModel,
  type RowData,
  type RowSelectionState,
  rowSelectionFeature,
  rowSortingFeature,
  type SortingState,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import * as React from 'react'
import { ArrowDown, ArrowUp } from '@/components/icons'
import { Checkbox } from '@/components/view/checkbox'
import { scrollRegion } from '@/components/view/scroll-region'
import { cn } from '@/lib/utils'

/**
 * A table to work in: rows that are picked, sorted, opened and acted on,
 * columns that are dragged wider, and any content in a cell. The row model,
 * sorting, selection and sizing are TanStack Table's; this is the markup and
 * the look. For a read-only table a model writes, use the catalog's
 * `DataTable`.
 */

type SortValue = string | number | boolean | null | undefined

export interface DataGridColumn<Row> {
  id: string
  header: React.ReactNode
  /**
   * What the column sorts by, and what it shows without a `cell`. A column
   * with no `value` cannot be sorted.
   */
  value?: (row: Row) => SortValue
  /** The cell's content, when it is more than the value: a badge, a meter, a button. */
  cell?: (row: Row) => React.ReactNode
  /** `end` right-aligns the column in tabular figures: numbers. */
  align?: 'start' | 'end'
  /** The starting width in pixels. Default 160. */
  width?: number
  minWidth?: number
  sortable?: boolean
  resizable?: boolean
}

export interface DataGridSort {
  id: string
  desc: boolean
}

export interface DataGridProps<Row> {
  rows: readonly Row[]
  /** Keep the array's identity stable (module scope, or a memo). */
  columns: readonly DataGridColumn<Row>[]
  /** A stable id per row: selection is kept by it. */
  getRowId: (row: Row) => string
  /** Draws the checkbox column. */
  selectable?: boolean
  /** The picked rows' ids. Leave out for the grid to hold them itself. */
  selection?: readonly string[]
  onSelectionChange?: (ids: string[]) => void
  defaultSort?: DataGridSort
  onSortChange?: (sort: DataGridSort | null) => void
  /** Makes rows pressable: with the pointer, or Enter on a focused row. */
  onRowClick?: (row: Row) => void
  /** The row that is open beside the grid. */
  activeRowId?: string | null
  /** Shown in place of the rows when there are none. */
  empty?: React.ReactNode
  /** A CSS length. Past it the rows scroll under a header that stays. */
  maxHeight?: string
  className?: string
  'aria-label'?: string
  /** What a row is called, for its checkbox: "Select Northwind". */
  getRowLabel?: (row: Row) => string
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowSelectionFeature,
  columnSizingFeature,
  columnResizingFeature,
})

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

/** Numbers by size, everything else as text; ascending, the table reverses it. */
function compare(a: SortValue, b: SortValue): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return collator.compare(String(a ?? ''), String(b ?? ''))
}

const INTERACTIVE = 'button, a, input, select, textarea, label, [role="checkbox"], [role="menuitem"], [role="separator"]'
/** How far an arrow key moves a column's edge, in pixels. */
const RESIZE_STEP = 16
const gridScroll = scrollRegion('Table, scrolls')
const SELECT_WIDTH = 40

export function DataGrid<Row extends RowData>({
  rows,
  columns,
  getRowId,
  selectable = false,
  selection,
  onSelectionChange,
  defaultSort,
  onSortChange,
  onRowClick,
  activeRowId,
  empty,
  maxHeight,
  className,
  'aria-label': ariaLabel,
  getRowLabel,
}: DataGridProps<Row>) {
  const headId = React.useId()
  const [sorting, setSorting] = React.useState<SortingState>(defaultSort ? [defaultSort] : [])
  const [ownSelection, setOwnSelection] = React.useState<RowSelectionState>({})
  const rowSelection = React.useMemo(
    () => (selection ? Object.fromEntries(selection.map((id) => [id, true as const])) : ownSelection),
    [selection, ownSelection],
  )

  const byId = React.useMemo(() => new Map(columns.map((column) => [column.id, column])), [columns])
  const defs = React.useMemo(
    () =>
      columns.map((column): ColumnDef<typeof features, Row> => ({
        id: column.id,
        accessorFn: (row: Row) => column.value?.(row),
        enableSorting: column.sortable ?? Boolean(column.value),
        enableResizing: column.resizable ?? true,
        size: column.width ?? 160,
        minSize: column.minWidth ?? 64,
        sortUndefined: 'last' as const,
        sortFn: (a, b) => compare(column.value?.(a.original), column.value?.(b.original)),
      })),
    [columns],
  )
  const data = React.useMemo(() => [...rows], [rows])

  const table = useTable<typeof features, Row>({
    features,
    columns: defs,
    data,
    getRowId,
    state: { sorting, rowSelection },
    enableRowSelection: selectable,
    columnResizeMode: 'onChange',
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater
      setSorting(next)
      onSortChange?.(next[0] ? { id: next[0].id, desc: next[0].desc } : null)
    },
    onRowSelectionChange: (updater) => {
      const next = typeof updater === 'function' ? updater(rowSelection) : updater
      if (!selection) setOwnSelection(next)
      onSelectionChange?.(Object.keys(next).filter((id) => next[id]))
    },
  })

  const headers = table.getHeaderGroups()[0]?.headers ?? []
  const body = table.getRowModel().rows
  const allPicked = table.getIsAllRowsSelected()
  const somePicked = table.getIsSomeRowsSelected()
  const width = table.getTotalSize() + (selectable ? SELECT_WIDTH : 0)

  return (
    <div
      className={cn('td-grid', className)}
      data-td-component="data-grid"
      style={maxHeight ? { maxHeight } : undefined}
      ref={gridScroll}
    >
      <table aria-label={ariaLabel} style={{ width }}>
        <colgroup>
          {selectable && <col style={{ width: SELECT_WIDTH }} />}
          {headers.map((header) => (
            <col key={header.id} style={{ width: header.getSize() }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {selectable && (
              <th scope="col" className="td-grid-select">
                <Checkbox
                  aria-label="Select all rows"
                  checked={allPicked && body.length > 0}
                  indeterminate={somePicked && !allPicked}
                  onChange={(on) => table.toggleAllRowsSelected(on)}
                />
              </th>
            )}
            {headers.map((header) => {
              const column = byId.get(header.column.id)
              const sorted = header.column.getIsSorted()
              const Mark = sorted === 'desc' ? ArrowDown : ArrowUp
              return (
                <th
                  key={header.id}
                  scope="col"
                  data-align={column?.align}
                  aria-sort={sorted ? (sorted === 'desc' ? 'descending' : 'ascending') : undefined}
                >
                  {header.column.getCanSort() ? (
                    <button
                      type="button"
                      className="td-grid-sort"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <span className="td-grid-head" id={`${headId}-${header.id}`}>
                        {column?.header}
                      </span>
                      <span
                        aria-hidden="true"
                        className="td-grid-sort-mark"
                        data-sorted={sorted ? '' : undefined}
                      >
                        <Mark size={12} />
                      </span>
                    </button>
                  ) : (
                    <span className="td-grid-head" id={`${headId}-${header.id}`}>
                      {column?.header}
                    </span>
                  )}
                  {header.column.getCanResize() && (
                    // Cells clip to their column, so the width decides what
                    // can be read: the arrow keys move the edge as a drag
                    // does, and Enter puts it back.
                    <span
                      role="separator"
                      aria-orientation="vertical"
                      aria-labelledby={`${headId}-${header.id}`}
                      aria-valuenow={Math.round(header.getSize())}
                      aria-valuemin={column?.minWidth ?? 64}
                      tabIndex={0}
                      onKeyDown={(event) => {
                        const by =
                          event.key === 'ArrowRight' ? RESIZE_STEP : event.key === 'ArrowLeft' ? -RESIZE_STEP : 0
                        if (by) {
                          event.preventDefault()
                          const size = Math.max(column?.minWidth ?? 64, header.getSize() + by)
                          table.setColumnSizing((sizes) => ({ ...sizes, [header.column.id]: size }))
                        } else if (event.key === 'Enter') {
                          event.preventDefault()
                          header.column.resetSize()
                        }
                      }}
                      className="td-grid-resizer"
                      data-resizing={header.column.getIsResizing() ? '' : undefined}
                      onMouseDown={header.getResizeHandler()}
                      onTouchStart={header.getResizeHandler()}
                      onDoubleClick={() => header.column.resetSize()}
                    />
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {body.map((row) => {
            const picked = row.getIsSelected()
            return (
              <tr
                key={row.id}
                data-selected={picked ? '' : undefined}
                data-active={row.id === activeRowId ? '' : undefined}
                aria-current={row.id === activeRowId ? 'true' : undefined}
                data-pressable={onRowClick ? '' : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={
                  onRowClick &&
                  ((event) => {
                    // A press on a control in the row is that control's.
                    if ((event.target as Element).closest(INTERACTIVE)) return
                    onRowClick(row.original)
                  })
                }
                onKeyDown={
                  onRowClick &&
                  ((event) => {
                    if (event.key === 'Enter' && event.target === event.currentTarget) {
                      onRowClick(row.original)
                    }
                  })
                }
              >
                {selectable && (
                  <td className="td-grid-select">
                    <Checkbox
                      aria-label={
                        getRowLabel ? `Select ${getRowLabel(row.original)}` : `Select row ${row.index + 1}`
                      }
                      checked={picked}
                      onChange={(on) => row.toggleSelected(on)}
                    />
                  </td>
                )}
                {headers.map((header) => {
                  const column = byId.get(header.column.id)
                  return (
                    <td key={header.id} data-align={column?.align}>
                      {column?.cell ? column.cell(row.original) : column?.value?.(row.original)}
                    </td>
                  )
                })}
              </tr>
            )
          })}
          {body.length === 0 && (
            <tr className="td-grid-empty">
              <td colSpan={headers.length + (selectable ? 1 : 0)}>{empty ?? 'Nothing to show.'}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
