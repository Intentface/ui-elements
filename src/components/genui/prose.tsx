import type { Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { HTTP_URL } from '@shared/lib/genui/catalog'
import { Markdown } from '@/components/chat/markdown'
import { NewTab } from './said'

/** The part of a Markdown syntax tree this file reads. */
interface MdNode {
  type: string
  value?: string
  children?: MdNode[]
}

/**
 * Keeps a single line break as a break. Markdown joins the lines of a
 * paragraph into one, which suits prose a person wrapped by hand but not
 * text a script built from lines of data (a menu, an address): each line
 * would run into the next. Code keeps its own lines; it is not a text node.
 */
function keepLineBreaks() {
  const walk = (node: MdNode) => {
    if (!node.children) return
    node.children = node.children.flatMap((child): MdNode[] => {
      if (child.type === 'text' && child.value?.includes('\n')) {
        return child.value
          .split(/\r?\n/)
          .flatMap((part, i) =>
            i === 0
              ? [{ type: 'text', value: part }]
              : [{ type: 'break' }, { type: 'text', value: part }],
          )
      }
      walk(child)
      return [child]
    })
  }
  return (tree: MdNode) => walk(tree)
}

const PLUGINS = [remarkGfm, keepLineBreaks]

/**
 * A link only to a web address; anything else (a relative path, `mailto:`)
 * is its words alone. The same rule as every other link a view may carry.
 */
const COMPONENTS: Components = {
  a: ({ href, children }) =>
    href && HTTP_URL.test(href) ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
        <NewTab />
      </a>
    ) : (
      <>{children}</>
    ),
}

/**
 * A view's Markdown, drawn in the chat's prose styles. A picture is not
 * drawn: the reader's browser would fetch an address the model wrote the
 * moment the view draws (see `UPLOAD_REF`). Raw HTML is never drawn.
 */
export function Prose({ text }: { text: string }) {
  return (
    <Markdown
      className="td-view-prose"
      remarkPlugins={PLUGINS}
      components={COMPONENTS}
      disallowedElements={['img']}
    >
      {text}
    </Markdown>
  )
}
