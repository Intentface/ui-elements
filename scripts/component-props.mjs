/**
 * The props of every widget, read from its types: what the references list
 * under a specimen (the catalog's components list theirs from their schema).
 *
 *   node scripts/component-props.mjs    writes src/components/props.gen.json
 *
 * A component is an export of `src/components/view` or `src/components/app`
 * that can be called with props; a part of a compound one (`Shell.Sidebar`)
 * is listed under its dotted name. The attributes a component only passes on
 * to its element (React's and the DOM's) are counted, not listed.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ENTRIES = ['src/components/view/index.ts', 'src/components/app/index.ts']
export const OUTPUT = path.join(ROOT, 'src/components/props.gen.json')

const TYPE_FORMAT =
  ts.TypeFormatFlags.NoTruncation |
  ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope |
  ts.TypeFormatFlags.UseSingleQuotesForStringLiteralType

/** Declared by React or the DOM: an attribute of the element, not a prop of the widget. */
const isNative = (symbol) => {
  const declarations = symbol.getDeclarations() ?? []
  return (
    declarations.length > 0 &&
    declarations.every((d) => /node_modules\/(@types\/react|typescript)\//.test(d.getSourceFile().fileName))
  )
}

/** A type as a reader would write it: no `undefined` an optional prop implies, React's names short. */
const unwrap = (type) => {
  if (!type.startsWith('(') || !type.endsWith(')')) return type
  let depth = 0
  for (let i = 0; i < type.length - 1; i += 1) {
    if (type[i] === '(') depth += 1
    if (type[i] === ')') depth -= 1
    if (depth === 0) return type
  }
  return type.slice(1, -1)
}
const tidy = (type) =>
  unwrap(type
    .replace(/ \| undefined$/, '')
    .replace(/^undefined \| /, '')
    .replaceAll('string | number | bigint | boolean | ReactElement<unknown, string | JSXElementConstructor<any>> | Iterable<ReactNode> | ReactPortal | Promise<AwaitedReactNode>', 'ReactNode')
    .replaceAll('ReactElement<unknown, string | JSXElementConstructor<any>>', 'ReactElement')
    .replaceAll('React.', ''))

const isComponentName = (name) => /^[A-Z][A-Za-z0-9]*$/.test(name)

export function readComponentProps() {
  const configPath = path.join(ROOT, 'tsconfig.app.json')
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(configPath, ts.sys.readFile).config,
    ts.sys,
    ROOT,
  )
  const files = ENTRIES.map((entry) => path.join(ROOT, entry))
  const program = ts.createProgram(files, { ...config.options, noEmit: true, incremental: false, composite: false })
  const checker = program.getTypeChecker()
  const out = {}

  const text = (parts) => ts.displayPartsToString(parts).replace(/\s+/g, ' ').trim()

  /** A named set of literals (`ButtonVariant`) is told as its members: the name says nothing to a reader. */
  const typeText = (type) => {
    const members = type.isUnion() ? type.types.filter((t) => !(t.flags & ts.TypeFlags.Undefined)) : [type]
    const literal = (t) => (t.flags & (ts.TypeFlags.StringLiteral | ts.TypeFlags.NumberLiteral)) !== 0
    if (members.length > 1 && members.every(literal)) {
      return members
        .map((t) => checker.typeToString(t, undefined, TYPE_FORMAT))
        .sort()
        .join(' | ')
    }
    return tidy(checker.typeToString(type, undefined, TYPE_FORMAT))
  }

  const describe = (name, symbol, at) => {
    const type = checker.getTypeOfSymbolAtLocation(symbol, at)
    const signature = type.getCallSignatures()[0]
    if (!signature || signature.getParameters().length > 2) return type
    const parameter = signature.getParameters()[0]
    const props = []
    let native = 0
    if (parameter) {
      const propsType = checker.getTypeOfSymbolAtLocation(parameter, at)
      for (const prop of checker.getPropertiesOfType(checker.getApparentType(propsType))) {
        if (isNative(prop)) {
          native += 1
          continue
        }
        const optional = (prop.flags & ts.SymbolFlags.Optional) !== 0
        const propType = checker.getTypeOfSymbolAtLocation(prop, at)
        props.push({
          name: prop.getName(),
          type: typeText(propType),
          ...(optional ? {} : { required: true }),
          ...(text(prop.getDocumentationComment(checker)) ? { doc: text(prop.getDocumentationComment(checker)) } : {}),
        })
      }
    }
    const aliased = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
    // Said on the component, or else on its props (`interface SliderProps`).
    const propsSymbol = parameter && checker.getTypeOfSymbolAtLocation(parameter, at)
    const doc =
      text(aliased.getDocumentationComment(checker)) ||
      text((propsSymbol?.aliasSymbol ?? propsSymbol?.symbol)?.getDocumentationComment(checker) ?? [])
    out[name] = { ...(doc ? { doc } : {}), props, ...(native ? { native } : {}) }
    return type
  }

  for (const file of files) {
    const source = program.getSourceFile(file)
    const module = checker.getSymbolAtLocation(source)
    for (const symbol of checker.getExportsOfModule(module)) {
      const name = symbol.getName()
      if (!isComponentName(name)) continue
      const resolved = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
      if (!(resolved.flags & ts.SymbolFlags.Value)) continue
      const type = describe(name, symbol, source)
      if (!(name in out)) continue
      // The parts of a compound component: Shell.Sidebar, Nav.Item.
      for (const part of type.getProperties()) {
        if (isComponentName(part.getName())) describe(`${name}.${part.getName()}`, part, source)
      }
    }
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)))
}

export const serialize = (props) => `${JSON.stringify(props, null, 2)}\n`
/** The file as it stands, to tell whether it is behind the types. */
export const readGenerated = () => readFileSync(OUTPUT, 'utf8')

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const props = readComponentProps()
  writeFileSync(OUTPUT, serialize(props))
  console.log(`${Object.keys(props).length} components → ${path.relative(ROOT, OUTPUT)}`)
}
