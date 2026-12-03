import type { ResolvedTree } from '@intentface/ui/generative'
import type { GenUiCatalog } from './catalog'

/**
 * The chat's generative UI tool: the assistant answers with a view tree over
 * the genUI catalog, and the chat draws it in the answer. One name for the
 * server that offers the tool and the client that reads its parts.
 */
export const SHOW_UI_TOOL = 'show_ui'

/** The AI-SDK part type a call to it arrives as. */
export const SHOW_UI_PART_TYPE = `tool-${SHOW_UI_TOOL}` as const

/**
 * Bound answers keep their finished tree as a snapshot. Inline-only answers
 * need no snapshot: their input already contains every value. `toModelOutput`
 * keeps snapshot rows out of the model's context, including on later turns.
 */
export type ShowUiOutput =
  | { shown: true; tree?: ResolvedTree<GenUiCatalog> }
  | { error: string }

/** The saved answer once resolved; the input while streaming or for older calls. */
export function shownUiSpec(input: unknown, output: unknown): unknown {
  if (
    output &&
    typeof output === 'object' &&
    'shown' in output &&
    output.shown === true &&
    'tree' in output &&
    output.tree
  ) {
    return output.tree
  }
  return input
}
