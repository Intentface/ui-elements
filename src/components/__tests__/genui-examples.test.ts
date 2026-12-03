import { describe, expect, it } from 'vitest'
import { tree } from '@intentface/ui/generative'
import { genUiCatalog } from '@shared/lib/genui/catalog'
import {
  GENUI_EXAMPLE_ORDER,
  GENUI_EXAMPLES,
} from '@/components/genui/examples'

describe('component reference examples', () => {
  it('has one for every catalog component', () => {
    expect([...GENUI_EXAMPLE_ORDER].sort()).toEqual(
      Object.keys(genUiCatalog.components).sort(),
    )
  })

  it.each(
    GENUI_EXAMPLE_ORDER,
  )('%s is a valid tree that draws it', async (type) => {
    const { example } = GENUI_EXAMPLES[type]
    const result = await tree.validate(example, genUiCatalog)
    expect(result.issues ?? []).toEqual([])
    // An example that never names its component shows something else.
    expect(Object.values(example.elements).map((el) => el.type)).toContain(type)
    // Nothing dangles: every child a node names is in the tree.
    for (const element of Object.values(example.elements)) {
      for (const child of element.children ?? []) {
        expect(example.elements[child]).toBeDefined()
      }
    }
  })
})
