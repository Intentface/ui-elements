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
  { value: 'crm', label: 'CRM workspace', render: (narrow: boolean) => <CrmWorkspace narrow={narrow} /> },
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
  // A phone or a tablet: the frame gives its room to the app, and a sidebar starts folded.
  const narrow = width !== null
  return (
    <div className="p-4">
      <div className="mx-auto" style={{ maxWidth: width ?? 1600 }}>
        <div className="pg-scroll mb-3 overflow-x-auto">
          <Segmented
            label="Screen"
            value={screen.value}
            options={SCREENS.map(({ value, label }) => ({ value, label }))}
            onChange={setId}
          />
        </div>
        {/* Each app draws its own frame; side by side, each mode keeps a ground to stand on. */}
        <div className={mode === 'split' ? 'pg-frame' : undefined}>
          <Surfaces mode={mode} surfaceClassName={mode === 'split' ? '@container p-3' : '@container bg-transparent!'}>
            {() => (
              <div key={`${screen.value}:${narrow}`} style={THEME_SPACING}>
                {screen.render(narrow)}
              </div>
            )}
          </Surfaces>
        </div>
      </div>
    </div>
  )
}
