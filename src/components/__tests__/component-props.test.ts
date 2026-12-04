import { describe, expect, it } from 'vitest'
import { APP_SPECIMENS, AppSpecimenGroup } from '@/components/app/specimens'
import { COMPONENT_PROPS } from '@/components/component-props'
import { APP_GROUPS, CONTROL_SPECIMENS } from '@/components/genui/control-specimens'
// @ts-expect-error A build script, plain JavaScript.
import { readComponentProps, readGenerated, serialize } from '../../../scripts/component-props.mjs'

describe('the widgets\' props reference', () => {
  it('is what the types say now (run `pnpm props`)', () => {
    expect(readGenerated()).toBe(serialize(readComponentProps()))
  }, 60_000)

  it('names the widgets of every App UI specimen', () => {
    const groups: readonly string[] = [
      ...APP_GROUPS,
      ...Object.values(AppSpecimenGroup).filter((group) => group !== AppSpecimenGroup.Widgets),
    ]
    for (const specimen of [...CONTROL_SPECIMENS, ...APP_SPECIMENS]) {
      if (!groups.includes(specimen.group)) continue
      expect(specimen.components?.length, specimen.name).toBeGreaterThan(0)
      for (const name of specimen.components ?? []) expect(COMPONENT_PROPS[name], name).toBeDefined()
    }
  })
})
