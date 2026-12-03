import * as React from 'react'
import { Segmented } from '../ui/controls'
import { CrmWorkspace } from './crm'
import { KanbanBoard } from './kanban'
import { ResourcePlanner, ScenarioPlanner } from './screens'
import { type PreviewMode, Surfaces } from './surface'

/* ──────────────────────────────────────
   App UI: the interactive widgets at work in small apps of the kind a model
   builds inside a product (a scenario to plan, a team's weeks to hand out, a
   board to move cards on), beside one whole workspace. Each holds its own
   state in React and does nothing outside itself: how a model's view names
   state and actions is each app's own decision, and none is made here.

   Layout is Tailwind, with its spacing unit set to the theme's (--td-space),
   so the Space setting moves these screens as it moves the widgets.
   ────────────────────────────────────── */

const SCREENS = [
  { value: 'crm', label: 'CRM workspace', render: () => <CrmWorkspace /> },
  { value: 'scenario', label: 'Scenario planner', render: () => <ScenarioPlanner /> },
  { value: 'resources', label: 'Resource planner', render: () => <ResourcePlanner /> },
  { value: 'kanban', label: 'Kanban board', render: () => <KanbanBoard /> },
] as const
type ScreenId = (typeof SCREENS)[number]['value']

/** Tailwind's spacing unit, set to the theme's: the screens follow Space. */
const THEME_SPACING = { '--spacing': 'var(--td-space, 0.25rem)' } as React.CSSProperties

export function AppUi({ mode, width }: { mode: PreviewMode; width: number | null }) {
  const [id, setId] = React.useState<ScreenId>('crm')
  const screen = SCREENS.find((s) => s.value === id) ?? SCREENS[0]
  return (
    <div className="px-6 py-6">
      <div className="mx-auto" style={{ maxWidth: width ?? 1600 }}>
        <div className="mb-3">
          <Segmented
            label="Screen"
            value={screen.value}
            options={SCREENS.map(({ value, label }) => ({ value, label }))}
            onChange={setId}
          />
        </div>
        <div className="pg-frame">
          <Surfaces mode={mode} surfaceClassName="@container p-6">
            {() => (
              <div key={screen.value} style={THEME_SPACING}>
                {screen.render()}
              </div>
            )}
          </Surfaces>
        </div>
      </div>
    </div>
  )
}
