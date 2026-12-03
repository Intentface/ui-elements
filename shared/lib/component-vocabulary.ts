/**
 * Machine-readable map of the stamped `data-td-component` handles → their
 * `data-td-variant` value set, used by the Theme 2.0 `components` token map
 * (M4). A `components` key is `component[-variant][-state]`; the validator
 * parses it against this vocabulary (see `parseComponentKey` in
 * shared/lib/theme-2-schema.ts) and the stamp-parity test asserts every handle
 * here is actually stamped on the rendered component.
 *
 * Hand-maintained (React-free, so the validator imports it directly). Kept a
 * curated foundation: extend a row's `variants` and the matching stamp together.
 *
 * Invariant (pinned by the contract test): no `variants` entry may be one of the
 * reserved state words {hover, focus, focus-visible, active, disabled}, else a
 * key like `tab-active` would be ambiguous.
 */
export const COMPONENT_VOCABULARY: Record<string, { variants: string[] }> = {
  button: {
    variants: ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'],
  },
  badge: {
    variants: [
      'default',
      'secondary',
      'destructive',
      'success',
      'warning',
      'outline',
    ],
  },
  alert: { variants: ['default', 'destructive', 'success', 'warning'] },
  card: { variants: [] },
  'stat-card': { variants: [] },
  'quote-block': { variants: [] },
  avatar: { variants: [] },
  input: { variants: [] },
  textarea: { variants: [] },
  select: { variants: [] },
  'color-input': { variants: [] },
  separator: { variants: [] },
}
