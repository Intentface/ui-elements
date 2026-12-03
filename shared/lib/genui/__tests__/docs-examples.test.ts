import { describe, expect, it } from 'vitest'
import { tree } from '@intentface/ui/generative'
import { genUiCatalog } from '../catalog'
import { showUiToolDescription } from '../show-ui-tool'
import guide from '../../../../docs/composing-views.md?raw'

/** Every ```json block in the guide that is a whole tree (has root + elements). */
const trees = [...guide.matchAll(/```json\n([\s\S]*?)```/g)]
  .map((m) => {
    try {
      return JSON.parse(m[1]) as unknown
    } catch {
      return null // a fragment ("cells": …), not a whole tree
    }
  })
  .filter(
    (v): v is { root: string; elements: object } =>
      !!v && typeof v === 'object' && 'root' in v && 'elements' in v,
  )

describe('docs/composing-views.md', () => {
  it('has whole-tree examples to check', () => {
    expect(trees.length).toBeGreaterThan(0)
  })

  it.each(trees.map((t, i) => [i, t] as const))(
    'example %i validates against the catalog',
    async (_, example) => {
      const result = await tree.validate(example, genUiCatalog)
      expect(result.issues ?? []).toEqual([])
    },
  )

  it('documents every catalog component', () => {
    for (const name of Object.keys(genUiCatalog.components)) {
      expect(guide, name).toContain(`\`${name}\``)
    }
  })
})

describe('show_ui tool description', () => {
  it('names every catalog component, inline or in the rest list', () => {
    const description = showUiToolDescription()
    for (const name of Object.keys(genUiCatalog.components)) {
      expect(description, name).toContain(name)
    }
  })
})
