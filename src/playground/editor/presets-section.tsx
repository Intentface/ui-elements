import { PRESETS } from '../lib/presets'
import { playground, usePlayground } from '../state/theme-store'
import { Section } from '../ui/controls'
import { Select } from '@/components/view'

const OPTIONS = PRESETS.map((preset) => ({ value: preset.theme.id, label: preset.theme.name }))

export function PresetsSection() {
  const presetId = usePlayground((s) => s.presetId)
  return (
    <Section title="Start from">
      <div className="w-full" aria-label="Start from a preset">
        <Select
          // An edited theme is no preset's: the placeholder shows until one is picked again.
          value={presetId ?? ''}
          placeholder="Custom"
          options={OPTIONS}
          onValueChange={(id) => {
            const preset = PRESETS.find((candidate) => candidate.theme.id === id)
            if (preset) playground.applyPreset(preset)
          }}
        />
      </div>
    </Section>
  )
}
