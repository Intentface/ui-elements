import * as React from 'react'
import { Funnel, X } from '@/components/icons'
import { Combobox } from '@/components/view/combobox'
import { Input } from '@/components/view/input'
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@/components/view/menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/view/popover'
import { cn } from '@/lib/utils'
import { describeFilter, emptyFilter, type Filter, type FilterField, FilterKind } from './filter'

interface ChipProps<Row> {
  filter: Filter
  field: FilterField<Row>
  /** Opens its value straight away: the reader has just added it. */
  fresh: boolean
  onChange: (filter: Filter) => void
  onRemove: () => void
}

/**
 * One condition, in three parts that each do one thing: the operator flips
 * between "is" and "is not", the value opens what edits it, and the cross
 * removes the filter.
 */
function FilterChip<Row>({ filter, field, fresh, onChange, onRemove }: ChipProps<Row>) {
  const { operator, value } = describeFilter(filter, field)
  const unset = Array.isArray(filter.value) ? filter.value.length === 0 : filter.value === ''
  const valueButton = (
    <button type="button" className="td-filter-part td-filter-value" data-unset={unset ? '' : undefined} />
  )

  return (
    <span className="td-filter-chip" role="group" aria-label={`${field.label} ${operator} ${value}`}>
      <span className="td-filter-part td-filter-field">
        {/* The label names the field; its icon repeats it for the eye. */}
        {field.icon && (
          <span aria-hidden="true" className="contents">
            {field.icon}
          </span>
        )}
        <span className="td-ink">{field.label}</span>
      </span>
      <button
        type="button"
        className="td-filter-part td-filter-operator"
        aria-label={`${operator}: switch`}
        onClick={() => onChange({ ...filter, not: !filter.not })}
      >
        <span className="td-ink">{operator}</span>
      </button>
      {Array.isArray(filter.value) && (
        <Menu defaultOpen={fresh}>
          <MenuTrigger render={valueButton}>
            <span className="td-ink">{value}</span>
          </MenuTrigger>
          <MenuContent>
            {field.options?.map((option) => {
              const picked = filter.value as string[]
              return (
                <MenuCheckboxItem
                  key={option.value}
                  checked={picked.includes(option.value)}
                  onCheckedChange={(on) =>
                    onChange({
                      ...filter,
                      value: on
                        ? [...picked, option.value]
                        : picked.filter((item) => item !== option.value),
                    })
                  }
                >
                  {option.label}
                </MenuCheckboxItem>
              )
            })}
          </MenuContent>
        </Menu>
      )}
      {typeof filter.value === 'boolean' && (
        <Menu>
          <MenuTrigger render={valueButton}>
            <span className="td-ink">{value}</span>
          </MenuTrigger>
          <MenuContent>
            <MenuRadioGroup
              value={filter.value ? 'yes' : 'no'}
              onValueChange={(next) => onChange({ ...filter, value: next === 'yes' })}
            >
              <MenuRadioItem value="yes">Yes</MenuRadioItem>
              <MenuRadioItem value="no">No</MenuRadioItem>
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
      )}
      {typeof filter.value === 'string' && (
        <Popover defaultOpen={fresh}>
          <PopoverTrigger render={valueButton}>
            <span className="td-ink">{value}</span>
          </PopoverTrigger>
          <PopoverContent className="td-filter-text" aria-label={`${field.label} ${operator}`}>
            <Input
              autoFocus
              aria-label={`${field.label} ${operator}`}
              placeholder="Type to filter"
              value={filter.value}
              onChange={(event) => onChange({ ...filter, value: event.target.value })}
            />
          </PopoverContent>
        </Popover>
      )}
      <button
        type="button"
        className="td-filter-part td-filter-remove"
        aria-label={`Remove filter: ${field.label}`}
        onClick={onRemove}
      >
        <X size={12} aria-hidden="true" />
      </button>
    </span>
  )
}

/**
 * The filters over a list or a table: a chip per condition and a button that
 * adds one. The filters are the app's state (`value`, `onChange`), plain
 * data; `applyFilters` narrows rows with them, or the app sends them to its
 * server.
 */
export function FilterBar<Row>({
  fields,
  value,
  onChange,
  addLabel = 'Filter',
  className,
  children,
}: {
  fields: readonly FilterField<Row>[]
  value: readonly Filter[]
  onChange: (filters: Filter[]) => void
  addLabel?: string
  className?: string
  /** Drawn at the row's end: a count, a sort, a view switch. */
  children?: React.ReactNode
}) {
  // Which filter the reader has just added, so its value opens for them.
  const [fresh, setFresh] = React.useState<string | null>(null)
  const unused = fields.filter((field) => !value.some((filter) => filter.field === field.id))
  const replace = (next: Filter) =>
    onChange(value.map((filter) => (filter.field === next.field ? next : filter)))
  const bar = React.useRef<HTMLDivElement>(null)
  // A chip's remove button and Clear go with what they remove. Focus is
  // handed to the button that adds a filter, or it would fall back to the
  // page and the next Tab would start from its top.
  const handBack = () =>
    requestAnimationFrame(() => {
      if (document.activeElement && document.activeElement !== document.body) return
      bar.current?.querySelector<HTMLElement>('.td-filter-add')?.focus()
    })

  return (
    <div ref={bar} className={cn('td-filter-bar', className)} data-td-component="filter-bar">
      {value.map((filter) => {
        const field = fields.find((candidate) => candidate.id === filter.field)
        if (!field) return null
        return (
          <FilterChip
            key={filter.field}
            filter={filter}
            field={field}
            fresh={fresh === filter.field && field.kind !== FilterKind.Flag}
            onChange={replace}
            onRemove={() => {
              onChange(value.filter((other) => other.field !== filter.field))
              handBack()
            }}
          />
        )
      })}
      {unused.length > 0 && (
        <Combobox
          aria-label="Add a filter"
          searchPlaceholder="Filter by"
          options={unused.map((field) => ({ value: field.id, label: field.label, icon: field.icon }))}
          value={null}
          onValueChange={(id) => {
            const field = fields.find((candidate) => candidate.id === id)
            if (!field) return
            setFresh(field.id)
            onChange([...value, emptyFilter(field)])
          }}
          trigger={
            <button type="button" className="td-btn td-btn-ghost td-btn-sm td-filter-add">
              <Funnel size={14} aria-hidden="true" />
              <span className="td-ink">{addLabel}</span>
            </button>
          }
        />
      )}
      {value.length > 0 && (
        <button
          type="button"
          className="td-btn td-btn-ghost td-btn-sm td-filter-clear"
          aria-label="Clear all filters"
          onClick={() => {
            onChange([])
            handBack()
          }}
        >
          <span className="td-ink">Clear</span>
        </button>
      )}
      {children && <div className="td-filter-bar-end">{children}</div>}
    </div>
  )
}
