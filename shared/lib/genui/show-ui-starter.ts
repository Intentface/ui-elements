import { z } from 'zod'
import { genUiCatalog } from './catalog'

export type ComponentName = keyof typeof genUiCatalog.components

/**
 * The components `show_ui` documents in its own description, so the common
 * chat answer (a few numbers, a table, a draft) draws without first reading
 * the `create-view` skill. Everything else stays behind the skill: the whole
 * catalog inline was 30,000 characters on every chat request.
 *
 * A list of props narrows a component to the ones named, for one whose full
 * set is mostly options (a table's cell styling). `true` documents them all.
 * A guess at what chat answers need, not measured use: revisit it with real
 * transcripts.
 */
export const SHOW_UI_STARTER: Partial<
  Record<ComponentName, true | readonly string[]>
> = {
  Stack: true,
  Grid: true,
  Card: true,
  Heading: true,
  Text: true,
  Markdown: true,
  Statement: true,
  Metric: true,
  DataTable: ['columns', 'rows'],
  EmailPreview: true,
  Checklist: true,
}

type Json = Record<string, unknown>

const isJson = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A JSON Schema as a short type, the way a signature would write it. */
function typeOf(schema: unknown): string {
  if (!isJson(schema)) return 'any'
  if (Array.isArray(schema.enum)) {
    return schema.enum.map((value) => JSON.stringify(value)).join('|')
  }
  if ('const' in schema) return JSON.stringify(schema.const)
  const options = schema.anyOf ?? schema.oneOf
  if (Array.isArray(options)) {
    return [...new Set(options.map(typeOf))].join('|')
  }
  if (Array.isArray(schema.type)) {
    // A value the model writes as text or a number; null and boolean are
    // accepted but not worth a reader's attention here.
    const kinds = schema.type.filter(
      (kind) => kind === 'string' || kind === 'number',
    )
    return kinds.length > 0 ? kinds.join('|') : 'any'
  }
  if (schema.type === 'array') return `${wrap(typeOf(schema.items))}[]`
  if (schema.type === 'object') {
    if (!isJson(schema.properties)) return 'object'
    return `{${fields(schema)}}`
  }
  if (schema.type === 'integer') return 'number'
  return typeof schema.type === 'string' ? schema.type : 'any'
}

const wrap = (type: string) => (type.includes('|') ? `(${type})` : type)

/** An object schema's fields as `name: type, other?: type`. */
function fields(schema: Json, only?: readonly string[]): string {
  const properties = isJson(schema.properties) ? schema.properties : {}
  const required = Array.isArray(schema.required) ? schema.required : []
  return Object.entries(properties)
    .filter(([name]) => !only || only.includes(name))
    .map(
      ([name, property]) =>
        `${name}${required.includes(name) ? '' : '?'}: ${typeOf(property)}`,
    )
    .join(', ')
}

/**
 * One component as a line, written from the catalog so a changed prop changes
 * this text: `Name { props }: what it is`. `only` narrows the props to the
 * ones named. The description is cut to its first sentence unless `whole`:
 * the rest is options and binding advice, which a reader who is about to
 * edit that component needs and one skimming a list does not.
 */
export function describeComponent(
  name: ComponentName,
  options: { only?: readonly string[]; whole?: boolean } = {},
): string {
  const definition = genUiCatalog.components[name]
  const schema = z.toJSONSchema(definition.props as z.ZodType, {
    io: 'input',
    unrepresentable: 'any',
  }) as Json
  const holds = 'container' in definition && definition.container
  const what = options.whole
    ? definition.description
    : definition.description.split(/(?<=\.)\s/)[0]
  return `- ${name} { ${fields(schema, options.only)} }${holds ? ' + children' : ''}: ${what}`
}

/** The starter components as one line each. */
export function showUiStarter(): string {
  return Object.entries(SHOW_UI_STARTER)
    .map(([name, only]) =>
      describeComponent(name as ComponentName, {
        only: only === true ? undefined : only,
      }),
    )
    .join('\n')
}

/** Every catalog component the starter leaves out, for the description to name. */
export function showUiRest(): string[] {
  return Object.keys(genUiCatalog.components).filter(
    (name) => !(name in SHOW_UI_STARTER),
  )
}
