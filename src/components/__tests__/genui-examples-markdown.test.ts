import { describe, expect, it } from 'vitest'
import { markdown } from '@intentface/ui/generative'
import { genUiCatalog } from '@shared/lib/genui/catalog'
import { GENUI_EXAMPLE_ORDER, GENUI_EXAMPLES } from '@/components/genui/examples'

// The playground's Markdown button shows each example as text; every one
// should read as something.
describe('catalog examples as Markdown', () => {
  it.each(GENUI_EXAMPLE_ORDER)('%s reads as text', (type) => {
    const text = markdown.tree(GENUI_EXAMPLES[type].example as never, genUiCatalog)
    expect(text.trim().length).toBeGreaterThan(0)
  })
})
