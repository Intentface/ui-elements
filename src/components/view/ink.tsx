import * as React from 'react'

/**
 * Wraps the words among a control's children in a box trimmed to their ink
 * (`.td-ink`: capitals' top to the baseline), so the control centres the
 * letters and not the line box, which keeps room for descenders a label
 * rarely has. A control is a flex row, and the trim applies to a block, not
 * to a flex box: its words need a box of their own. Icons and other elements
 * pass through; words that touch stay one run, as they were one line.
 */
export function inked(children: React.ReactNode): React.ReactNode {
  if (typeof children === 'string' || typeof children === 'number') {
    return <span className="td-ink">{children}</span>
  }
  const out: React.ReactNode[] = []
  let run = ''
  const flush = () => {
    if (run.trim()) {
      out.push(
        <span key={`ink-${out.length}`} className="td-ink">
          {run}
        </span>,
      )
    }
    run = ''
  }
  for (const child of React.Children.toArray(children)) {
    if (typeof child === 'string' || typeof child === 'number') {
      run += child
    } else {
      flush()
      out.push(child)
    }
  }
  flush()
  return out
}
