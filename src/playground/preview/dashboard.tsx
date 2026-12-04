import * as React from 'react'
import { Play } from '@phosphor-icons/react'
import { GenUiView } from '@/components/genui/genui-view'
import { SAMPLES } from '@/components/genui/sample-view'
import { Button, Segmented } from '../ui/controls'
import { type PreviewMode, Surfaces } from './surface'
import { useStreamedSpec } from './use-stream'

const NO_DATA = {}

/**
 * The samples: views composed the way a model should answer, a dashboard and
 * a brief. The best single read of a theme, and of how a view streams in.
 */
export function Dashboard({ mode, width }: { mode: PreviewMode; width: number | null }) {
  const [id, setId] = React.useState(SAMPLES[0].id)
  const sample = SAMPLES.find((s) => s.id === id) ?? SAMPLES[0]
  const stream = useStreamedSpec(sample.spec)
  return (
    <div className="px-6 py-6">
      <div
        className="mx-auto"
        style={{ maxWidth: width ?? (mode === 'split' ? 1600 : 1040) }}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <Segmented
            label="Sample"
            value={sample.id}
            options={SAMPLES.map((s) => ({ value: s.id, label: s.title }))}
            onChange={setId}
          />
          <Button variant="field" onClick={stream.play}>
            <Play size={12} weight="fill" />
            Stream it in
          </Button>
        </div>
        <div ref={stream.stage} className="pg-frame grid grid-cols-[minmax(0,1fr)]">
          <Surfaces mode={mode} surfaceClassName="@container p-6">
            {() => (
              <GenUiView
                key={`${sample.id}-${stream.key}`}
                memoryKey={`sample-${sample.id}`}
                spec={stream.spec}
                data={NO_DATA}
                streaming={stream.streaming || undefined}
                inheritTheme
              />
            )}
          </Surfaces>
        </div>
      </div>
    </div>
  )
}
