/**
 * The value a prefix of a JSON text stands for so far, as a model's tool call
 * is read while it streams: open strings, arrays and objects are closed where
 * they stop, a key with no value yet is dropped, and a half-written literal
 * (`tru`, `-`) waits for the next chunk. `undefined` when nothing parses yet.
 */
export function parsePartialJson(text: string): unknown {
  let candidate = text
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const closed = close(candidate)
    if (closed !== null) {
      try {
        return JSON.parse(closed)
      } catch {
        // Fall through: cut back to the last structural boundary and retry.
      }
    }
    const cut = lastBoundary(candidate)
    if (cut < 0) return undefined
    candidate = candidate.slice(0, cut)
  }
  return undefined
}

/** The prefix with its open string and containers closed, or null. */
function close(text: string): string | null {
  const stack: string[] = []
  let inString = false
  let escaped = false
  for (const ch of text) {
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === '{' || ch === '[') stack.push(ch)
    else if (ch === '}' || ch === ']') stack.pop()
  }
  let out = text
  if (inString) out = (escaped ? out.slice(0, -1) : out) + '"'
  out = out.replace(/\s+$/, '')
  // A key still waiting for its value (a string just after `{` or `,`, in an
  // object) has nothing yet; nor has a trailing comma or colon.
  if (stack[stack.length - 1] === '{') {
    out = out.replace(/([{,])\s*"(?:[^"\\]|\\.)*"\s*:?\s*$/, '$1')
  }
  out = out.replace(/[:,]\s*$/, '')
  return out + stack.reverse().map((open) => (open === '{' ? '}' : ']')).join('')
}

/** Where to cut a prefix back to: before its last comma, after its last opener. */
function lastBoundary(text: string): number {
  let inString = false
  let escaped = false
  let boundary = -1
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === ',') boundary = i
    else if (ch === '{' || ch === '[') boundary = i + 1
  }
  return boundary >= text.length ? -1 : boundary
}
