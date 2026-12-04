import * as React from 'react'
import { Segmented } from '../ui/controls'
import { Replayed, ReplayActions, useReplay } from './app-replay'
import { DataDialog } from './component-list'
import { CRM_DATA, CrmWorkspace } from './crm'
import { KANBAN_DATA, KanbanBoard } from './kanban'
import { RESOURCE_DATA, ResourcePlanner, SCENARIO_DATA, ScenarioPlanner } from './screens'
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
  {
    value: 'crm',
    label: 'CRM workspace',
    render: (narrow: boolean) => <CrmWorkspace narrow={narrow} />,
    data: CRM_DATA,
  },
  { value: 'scenario', label: 'Scenario planner', render: () => <ScenarioPlanner />, data: SCENARIO_DATA },
  { value: 'resources', label: 'Resource planner', render: () => <ResourcePlanner />, data: RESOURCE_DATA },
  { value: 'kanban', label: 'Kanban board', render: () => <KanbanBoard />, data: KANBAN_DATA },
] as const
type ScreenId = (typeof SCREENS)[number]['value']

/** Tailwind's spacing unit, set to the theme's: the screens follow Space. */
const THEME_SPACING = { '--spacing': 'var(--td-space, 0.25rem)' } as React.CSSProperties

export function AppUi({ mode, width }: { mode: PreviewMode; width: number | null }) {
  const [id, setId] = React.useState<ScreenId>('crm')
  const screen = SCREENS.find((s) => s.value === id) ?? SCREENS[0]
  // A phone or a tablet: the frame gives its room to the app, and a sidebar starts folded.
  const narrow = width !== null
  // Each screen comes in as a widget does: streamed, waiting for its data, arriving.
  const replay = useReplay(screen.data)
  const [showData, setShowData] = React.useState(false)
  return (
    <div className="p-4">
      <div className="mx-auto" style={{ maxWidth: width ?? 1600 }}>
        <div className="mb-3 flex items-center gap-3">
          <div className="pg-scroll min-w-0 overflow-x-auto">
            <Segmented
              label="Screen"
              value={screen.value}
              options={SCREENS.map(({ value, label }) => ({ value, label }))}
              onChange={setId}
            />
          </div>
          <div className="ml-auto flex shrink-0 gap-0.5">
            <ReplayActions onReplay={replay.start} onData={() => setShowData(true)} />
          </div>
        </div>
        {/* Each app draws its own frame. */}
        <div>
          <Surfaces mode={mode} surfaceClassName="@container bg-transparent!">
            {() => (
              <div key={`${screen.value}:${narrow}`} style={THEME_SPACING}>
                <Replayed state={replay.state}>{() => screen.render(narrow)}</Replayed>
              </div>
            )}
          </Surfaces>
        </div>
      </div>
      <DataDialog title={screen.label} data={screen.data} open={showData} onClose={() => setShowData(false)} />
    </div>
  )
}
