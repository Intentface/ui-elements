import { type Tree, tree } from '@intentface/ui/generative'
import { type GenUiCatalog, genUiCatalog } from './catalog'
import { SHOW_UI_TOOL } from './show-ui'
import { showUiRest, showUiStarter } from './show-ui-starter'

/**
 * Everything a model needs to answer with UI, framework-agnostic: a tool
 * name, a description and a JSON Schema for its input, plus the check to run
 * on what comes back. Wire it into any tool-calling API (the README shows the
 * AI SDK and the Anthropic SDK).
 *
 * Two schemas, for two budgets:
 * - `showUiLooseInputSchema` is only the tree's shape. Pair it with the
 *   description, which documents the common components inline (~3 kB), and
 *   let `checkShowUiInput` send precise issues back for a retry. The default.
 * - `showUiInputSchema()` is the whole catalog as JSON Schema: every prop
 *   typed, and large (~170 kB, tens of thousands of tokens). For structured
 *   output modes and offline evaluation, not every chat request.
 */

export { SHOW_UI_TOOL }

/** The tool description: when to use it, the starter components, the rules. */
export function showUiToolDescription(): string {
  return [
    'Show the answer as UI. The UI appears in your reply where you make the call, so do not repeat its content in prose: write at most a sentence before or after it.',
    'The input is a tree: `root` names the top element, `elements` maps an id to `{ type, props, children? }`. Ids are yours, short and descriptive; every child id must exist and have one parent.',
    'These components cover most answers (`?` marks an optional prop):',
    showUiStarter(),
    'Keep it to one screen: the answer first, then the numbers, then the detail. Leave `gap` out. Fold a label into its number ("2 missed SLAs", not "Missed SLAs" over "2"), one sentence per note, and never say a thing twice. Colour (`tone`) means good or bad, nothing else.',
    `Also available: ${showUiRest().join(', ')}.`,
    'If the call comes back with issues, fix them and call again.',
  ].join('\n\n')
}

/** The strict input schema: every catalog component and its props. */
export function showUiInputSchema(): Record<string, unknown> {
  return tree.schema(genUiCatalog) as unknown as Record<string, unknown>
}

/** The loose input schema: the tree's shape only; the catalog checks the rest. */
export const showUiLooseInputSchema = {
  type: 'object',
  properties: {
    root: { type: 'string', description: 'Id of the top element.' },
    elements: {
      type: 'object',
      description: 'Every element by id.',
      additionalProperties: {
        type: 'object',
        properties: {
          type: { type: 'string', description: 'A component name.' },
          props: { type: 'object' },
          children: {
            type: 'array',
            items: { type: 'string' },
            description: 'Ids of child elements, for a container.',
          },
        },
        required: ['type', 'props'],
      },
    },
  },
  required: ['root', 'elements'],
} as const

export type ShowUiCheck =
  | { ok: true; tree: Tree<GenUiCatalog> }
  | { ok: false; error: string }

/**
 * Check a model's call against the catalog. On failure, `error` is worded for
 * the model: return it as the tool result and it will fix the call.
 */
export async function checkShowUiInput(input: unknown): Promise<ShowUiCheck> {
  const checked = await tree.validate(input, genUiCatalog)
  if (checked.issues) {
    return { ok: false, error: tree.formatIssues(checked.issues) }
  }
  return { ok: true, tree: checked.value }
}
