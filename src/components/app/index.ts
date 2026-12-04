/**
 * App UI: the frame and the working surfaces of an app, over the themed
 * widgets in `../view`. The headless parts under them are `@intentface/ui`
 * (shell, nav, tabs) and TanStack Table (the grid).
 */
export { Shell } from './shell'
export { Nav, NavTree, type NavGuide, type NavNode } from './nav'
export { TabStrip, useTabs } from './tab-strip'
export {
  DataGrid,
  type DataGridColumn,
  type DataGridProps,
  type DataGridSort,
} from './data-grid'
export { FilterBar } from './filter-bar'
export { Agenda, type AgendaEvent, type AgendaProps, AgendaTone, eventTime } from './agenda'
export { Kanban, type KanbanColumn, type KanbanProps } from './kanban'
export {
  applyFilters,
  describeFilter,
  emptyFilter,
  isFilterSet,
  type Filter,
  type FilterField,
  FilterKind,
  type FilterOption,
} from './filter'
