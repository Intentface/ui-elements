import * as React from 'react'
import type { ThemeDefinition } from '@/types/theme'
import { normalizeTheme } from '@/lib/themes'
import { type PaletteSeeds, themeColorsFromSeeds } from '../lib/palette'
import { DEFAULT_PRESET, PRESETS, type Preset } from '../lib/presets'

/**
 * The playground's one piece of state: the theme being edited and the seeds
 * its palette is generated from.
 *
 * It lives outside React so the preview never re-renders when it changes:
 * the preview reads only CSS variables, which `ThemeStyles` rewrites at most
 * once a frame. Editor controls subscribe to the slice they show
 * (`usePlayground(s => s.theme.shape.cornerRadius)`), so dragging one slider
 * re-renders that slider and nothing else.
 */
export interface PlaygroundState {
  theme: ThemeDefinition
  seeds: PaletteSeeds
  /** The preset this state started from, until it is edited. */
  presetId: string | null
}

type Listener = () => void

const STORAGE_KEY = 'intentface-ui-elements.theme.v1'
const HISTORY_LIMIT = 200
/** Changes with the same key closer together than this are one undo step. */
const COALESCE_MS = 600
const SAVE_DEBOUNCE_MS = 250

function fromPreset(preset: Preset): PlaygroundState {
  return {
    theme: normalizeTheme(structuredClone(preset.theme)),
    seeds: structuredClone(preset.seeds),
    presetId: preset.theme.id,
  }
}

function isState(value: unknown): value is PlaygroundState {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<PlaygroundState>
  return Boolean(
    v.theme?.colors && v.theme.typography && v.theme.shape && v.seeds?.light,
  )
}

function readSaved(): PlaygroundState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isState(parsed)) return null
    // An unedited preset is the preset as it is now, not as it was when saved.
    const preset = PRESETS.find((candidate) => candidate.theme.id === parsed.presetId)
    if (preset) return fromPreset(preset)
    return { ...parsed, theme: normalizeTheme(parsed.theme) }
  } catch {
    return null
  }
}

let state: PlaygroundState =
  (typeof window !== 'undefined' && readSaved()) || fromPreset(DEFAULT_PRESET)
const listeners = new Set<Listener>()
const past: PlaygroundState[] = []
const future: PlaygroundState[] = []
let lastCoalesce: { key: string; at: number } | null = null
let saveTimer: ReturnType<typeof setTimeout> | undefined

function emit() {
  for (const listener of listeners) listener()
}

function scheduleSave() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Private mode or full storage: the session still works, unsaved.
    }
  }, SAVE_DEBOUNCE_MS)
}

function commit(next: PlaygroundState, coalesce?: string) {
  if (next === state) return
  const now = performance.now()
  const merge =
    coalesce !== undefined &&
    lastCoalesce?.key === coalesce &&
    now - lastCoalesce.at < COALESCE_MS
  if (!merge) {
    past.push(state)
    if (past.length > HISTORY_LIMIT) past.shift()
  }
  future.length = 0
  lastCoalesce = coalesce === undefined ? null : { key: coalesce, at: now }
  state = next
  scheduleSave()
  emit()
}

export const playground = {
  getState: (): PlaygroundState => state,

  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },

  /**
   * Edit the theme. `coalesce` names a continuous gesture (a slider drag, a
   * colour picker): its changes collapse into one undo step.
   */
  updateTheme(
    recipe: (theme: ThemeDefinition) => ThemeDefinition,
    coalesce?: string,
  ) {
    commit({ ...state, theme: recipe(state.theme), presetId: null }, coalesce)
  },

  /** Change a seed and regenerate both palettes from the seeds. */
  updateSeeds(recipe: (seeds: PaletteSeeds) => PaletteSeeds, coalesce?: string) {
    const seeds = recipe(state.seeds)
    commit(
      { ...state, seeds, theme: withSeedPalette(state.theme, seeds), presetId: null },
      coalesce,
    )
  },

  /** Regenerate the palette from the current seeds, dropping hand edits. */
  resetPaletteToSeeds() {
    commit({ ...state, theme: withSeedPalette(state.theme, state.seeds) })
  },

  applyPreset(preset: Preset) {
    commit(fromPreset(preset))
  },

  /** Replace everything with an imported theme. Seeds stay as they were. */
  importTheme(theme: ThemeDefinition) {
    commit({ ...state, theme: normalizeTheme(theme), presetId: null })
  },

  /** Load a shared theme and its seeds (a share link). */
  importState(next: Pick<PlaygroundState, 'theme' | 'seeds'>) {
    commit({ theme: normalizeTheme(next.theme), seeds: next.seeds, presetId: null })
  },

  undo() {
    const previous = past.pop()
    if (!previous) return
    future.push(state)
    state = previous
    lastCoalesce = null
    scheduleSave()
    emit()
  },

  redo() {
    const next = future.pop()
    if (!next) return
    past.push(state)
    state = next
    lastCoalesce = null
    scheduleSave()
    emit()
  },

  canUndo: () => past.length > 0,
  canRedo: () => future.length > 0,
}

function withSeedPalette(
  theme: ThemeDefinition,
  seeds: PaletteSeeds,
): ThemeDefinition {
  const { colors, colorsDark } = themeColorsFromSeeds(seeds)
  return {
    ...theme,
    colors: {
      ...colors,
      extended: theme.colors.extended,
      guidance: theme.colors.guidance,
      rules: theme.colors.rules,
    },
    colorsDark: { ...pickExtended(theme.colorsDark), ...colorsDark },
  }
}

/** Dark values for extended colours survive a palette regeneration. */
function pickExtended(colorsDark: ThemeDefinition['colorsDark']) {
  const roles = new Set([
    'primary',
    'secondary',
    'accent',
    'background',
    'surface',
    'textPrimary',
    'textSecondary',
    'textMuted',
    'textEmphasis',
    'mediaEdge',
    'danger',
    'success',
    'warning',
  ])
  return Object.fromEntries(
    Object.entries(colorsDark ?? {}).filter(([key]) => !roles.has(key)),
  )
}

/**
 * Subscribe to one slice of the state. The component re-renders only when
 * the selected value changes (by `Object.is`), so select primitives or
 * slices that immutable updates leave untouched.
 */
export function usePlayground<T>(selector: (state: PlaygroundState) => T): T {
  return React.useSyncExternalStore(
    playground.subscribe,
    () => selector(state),
    () => selector(state),
  )
}

/** Undo/redo availability, for the toolbar. */
export function useHistory() {
  const undo = React.useSyncExternalStore(playground.subscribe, playground.canUndo)
  const redo = React.useSyncExternalStore(playground.subscribe, playground.canRedo)
  return { canUndo: undo, canRedo: redo }
}
