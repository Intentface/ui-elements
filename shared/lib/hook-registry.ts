/**
 * Theme 2.0 — hook handle registry (single source of truth).
 *
 * Hooks are the structural escape hatch of a brand record: free-form css-in-js
 * keyed on a stamped `data-td-hook` handle that names a *template region*
 * (the cover, the prose body, a section frame) — distinct from `data-td-component`
 * which targets an individual view widget.
 *
 * Lives in shared/ (React-free) so the Theme 2.0 validator checks `hooks` keys
 * against it directly. The TSX stamps handles via {@link tdHook} (so a typo
 * fails `tsc`); the stamp-parity test asserts every handle is actually stamped.
 *
 * To add a hook: add a row here and stamp it via `tdHook('name')` on the
 * template region.
 */

/** Structural shape of the stamped region — metadata for authoring/export. */
export const HookKind = {
  Block: 'block',
  Inline: 'inline',
  Container: 'container',
} as const
export type HookKind = (typeof HookKind)[keyof typeof HookKind]

interface HookDef {
  kind: HookKind
  /** One-line description of the stamped region. */
  doc: string
}

/**
 * The complete hook vocabulary. Each key is a stamped `data-td-hook` value.
 * Intentionally a curated foundation — extend in lockstep with the stamps
 * (the parity test enforces that every handle here is actually stamped).
 */
export const HOOK_HANDLES = {
  section: {
    kind: 'container',
    doc: 'a document section frame (alternating background region)',
  },
  cover: {
    kind: 'container',
    doc: 'the cover / title section region',
  },
  prose: {
    kind: 'block',
    doc: 'the long-form markdown prose body',
  },
} as const satisfies Record<string, HookDef>

export type HookHandle = keyof typeof HOOK_HANDLES

/**
 * Identity helper for stamping a hook handle in TSX:
 * `<div data-td-hook={tdHook('cover')}>`. Constrains the literal to the
 * registry so a mistyped handle is a compile error, not a silent no-op.
 */
export function tdHook(name: HookHandle): HookHandle {
  return name
}
