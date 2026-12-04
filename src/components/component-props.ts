import generated from './props.gen.json'

/**
 * The props of every widget in `./view` and `./app`, read from their types by
 * `scripts/component-props.mjs` (`pnpm props`). The references list them under
 * a specimen; a test fails when the file is behind the types.
 */
export interface ComponentProp {
  name: string
  type: string
  required?: boolean
  doc?: string
}
export interface ComponentReference {
  doc?: string
  props: ComponentProp[]
  /** How many attributes of its element it passes on, unlisted. */
  native?: number
}
/** A widget by its exported name; a part of a compound one is dotted (`Shell.Sidebar`). */
export type ComponentName = keyof typeof generated
export const COMPONENT_PROPS: Record<ComponentName, ComponentReference> = generated
