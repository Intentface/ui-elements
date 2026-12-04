import { Combobox as ComboboxPrimitive } from '@base-ui/react/combobox'
import type * as React from 'react'
import { CaretDown, Check, MagnifyingGlass } from '@/components/icons'
import { cn } from '@/lib/utils'
import { useThemeHost } from './theme-portal'

export interface ComboboxOption {
  value: string
  label: string
  /** A second, quieter line of the row. */
  description?: string
  /** Drawn before the label. */
  icon?: React.ReactNode
}

interface ComboboxBase {
  options: readonly ComboboxOption[]
  /** Shown in the trigger while nothing is picked. */
  placeholder?: string
  searchPlaceholder?: string
  /** Shown when the search matches nothing. */
  emptyText?: string
  /** With `false` the list has no search field: a select that draws its own rows. */
  searchable?: boolean
  disabled?: boolean
  /** Replaces the field-shaped trigger, for a picker opened from a button. */
  trigger?: React.ReactElement
  align?: 'start' | 'center' | 'end'
  className?: string
  'aria-label'?: string
  /** What a `Field` wires in: its label's target, its note, its error. */
  id?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-invalid'?: React.AriaAttributes['aria-invalid']
}

interface ComboboxSingle extends ComboboxBase {
  multiple?: false
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
}

interface ComboboxMultiple extends ComboboxBase {
  multiple: true
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (value: string[]) => void
}

export type ComboboxProps = ComboboxSingle | ComboboxMultiple

const sameOption = (a: ComboboxOption | null, b: ComboboxOption | null) => a?.value === b?.value

/**
 * A select with a search field: one option of many, or several with
 * `multiple`. The list filters as the reader types, and the keyboard, the
 * placement and dismissal are the headless primitive's.
 */
export function Combobox(props: ComboboxProps) {
  const {
    options,
    placeholder = 'Select',
    searchPlaceholder = 'Search',
    emptyText = 'Nothing matches.',
    searchable = true,
    disabled,
    trigger,
    align = 'start',
    className,
  } = props
  const [setOrigin, host] = useThemeHost()
  const find = (value: string) => options.find((option) => option.value === value)
  const pick = (values: readonly string[] | undefined) =>
    values?.map(find).filter((option): option is ComboboxOption => option !== undefined)

  // The primitive holds options; this widget's value is their `value` strings.
  const selection = props.multiple
    ? {
        value: pick(props.value),
        defaultValue: pick(props.defaultValue),
        onValueChange: (next: ComboboxOption[]) =>
          props.onValueChange?.(next.map((option) => option.value)),
      }
    : {
        value: props.value === undefined ? undefined : ((props.value && find(props.value)) || null),
        defaultValue: (props.defaultValue && find(props.defaultValue)) || null,
        onValueChange: (next: ComboboxOption | null) => props.onValueChange?.(next?.value ?? null),
      }

  const summary = (picked: ComboboxOption | ComboboxOption[] | null) => {
    const list = Array.isArray(picked) ? picked : picked ? [picked] : []
    if (list.length === 0) return <span data-placeholder="">{placeholder}</span>
    if (list.length > 2) return `${list.length} selected`
    return list.map((option) => option.label).join(', ')
  }

  // The trigger is the control: it takes the name and the notes.
  const named = {
    id: props.id,
    'aria-label': props['aria-label'],
    'aria-labelledby': props['aria-labelledby'],
    'aria-describedby': props['aria-describedby'],
    'aria-invalid': props['aria-invalid'],
  }

  const Root = ComboboxPrimitive.Root as React.ComponentType<Record<string, unknown>>
  return (
    <Root
      items={options}
      multiple={props.multiple === true}
      disabled={disabled}
      itemToStringLabel={(option: ComboboxOption) => option.label}
      itemToStringValue={(option: ComboboxOption) => option.value}
      isItemEqualToValue={sameOption}
      {...selection}
    >
      {trigger ? (
        <ComboboxPrimitive.Trigger ref={setOrigin} render={trigger} {...named} />
      ) : (
        <span className={cn('td-select-wrap', className)}>
          <ComboboxPrimitive.Trigger
            ref={setOrigin}
            className="td-select td-combobox-trigger"
            data-td-component="combobox"
            {...named}
          >
            <ComboboxPrimitive.Value>{summary}</ComboboxPrimitive.Value>
          </ComboboxPrimitive.Trigger>
          <CaretDown size={14} aria-hidden="true" className="td-select-caret" />
        </span>
      )}
      <ComboboxPrimitive.Portal container={host}>
        <ComboboxPrimitive.Positioner className="td-float-positioner" align={align} sideOffset={4}>
          <ComboboxPrimitive.Popup className="td-float td-combobox" aria-label={props['aria-label']}>
            {searchable && (
              <label className="td-combobox-search">
                <MagnifyingGlass size={14} aria-hidden="true" />
                <ComboboxPrimitive.Input
                  placeholder={searchPlaceholder}
                  // A placeholder is not a name: it goes as soon as a letter is typed.
                  aria-label={searchPlaceholder}
                  className="td-combobox-input"
                />
              </label>
            )}
            <ComboboxPrimitive.Empty className="td-combobox-empty">{emptyText}</ComboboxPrimitive.Empty>
            <ComboboxPrimitive.List className="td-combobox-list">
              {(option: ComboboxOption) => (
                <ComboboxPrimitive.Item key={option.value} value={option} className="td-menu-item">
                  {option.icon && (
                    <span className="td-menu-icon" aria-hidden="true">
                      {option.icon}
                    </span>
                  )}
                  <span className="td-menu-label">
                    {option.label}
                    {option.description && <span className="td-menu-desc">{option.description}</span>}
                  </span>
                  <ComboboxPrimitive.ItemIndicator className="td-menu-check">
                    <Check size={14} aria-hidden="true" />
                  </ComboboxPrimitive.ItemIndicator>
                </ComboboxPrimitive.Item>
              )}
            </ComboboxPrimitive.List>
          </ComboboxPrimitive.Popup>
        </ComboboxPrimitive.Positioner>
      </ComboboxPrimitive.Portal>
    </Root>
  )
}
