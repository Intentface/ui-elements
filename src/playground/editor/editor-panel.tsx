import * as React from 'react'
import {
  ArrowArcLeft,
  ArrowArcRight,
  Check,
  Export,
} from '@phosphor-icons/react'
import { parseThemeContent } from '@/lib/themes'
import {
  download,
  shareUrl,
  slug,
  themeCssExport,
  themeJson,
} from '../lib/export'
import { playground, useHistory, usePlayground } from '../state/theme-store'
import { Button, MenuItem, Popover } from '../ui/controls'
import { ColorsSection } from './colors-section'
import { OverridesSection } from './overrides-section'
import { PaletteSection } from './palette-section'
import { PresetsSection } from './presets-section'
import { ShapeSection } from './shape-section'
import { TypographySection } from './typography-section'

const isMac =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const MOD = isMac ? '⌘' : 'Ctrl'

function ThemeName() {
  const name = usePlayground((s) => s.theme.name)
  return (
    <input
      aria-label="Theme name"
      value={name}
      spellCheck={false}
      onChange={(e) =>
        playground.updateTheme(
          (t) => ({ ...t, name: e.target.value }),
          'theme-name',
        )
      }
      className="h-7 min-w-0 flex-1 rounded-md bg-transparent px-1.5 text-sm font-semibold text-pg-ink outline-none hover:bg-pg-hover focus:bg-pg-field focus:ring-2 focus:ring-pg-accent"
    />
  )
}

/** Says what just happened ("Copied") for a moment, in place of the label. */
function useFlash() {
  const [message, setMessage] = React.useState<string | null>(null)
  const timer = React.useRef<number | undefined>(undefined)
  const flash = (text: string) => {
    setMessage(text)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMessage(null), 1600)
  }
  return { message, flash }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

function ExportMenu() {
  const { message, flash } = useFlash()
  const fileInput = React.useRef<HTMLInputElement>(null)

  const run = async (action: () => Promise<string> | string) => {
    try {
      flash(await action())
    } catch {
      flash('Something went wrong')
    }
  }

  return (
    <>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          const theme = parseThemeContent(await file.text())
          if (theme) {
            playground.importTheme(theme)
            flash('Imported')
          } else {
            flash('Not a theme file')
          }
        }}
      />
      <Popover
        className="w-60"
        trigger={({ open, toggle, ref }) => (
          <Button
            ref={ref}
            variant="solid"
            size="md"
            aria-expanded={open}
            onClick={toggle}
          >
            {message ? <Check size={13} weight="bold" /> : <Export size={13} />}
            {message ?? 'Export'}
          </Button>
        )}
      >
        {(close) => {
          const pick = (action: () => Promise<string> | string) => () => {
            close()
            void run(action)
          }
          const theme = () => playground.getState().theme
          return (
            <div role="menu">
              <MenuItem
                hint="JSON"
                onSelect={pick(async () =>
                  (await copyText(themeJson(theme()))) ? 'Copied JSON' : 'Copy failed',
                )}
              >
                Copy theme
              </MenuItem>
              <MenuItem
                hint="CSS"
                onSelect={pick(async () =>
                  (await copyText(themeCssExport(theme())))
                    ? 'Copied CSS'
                    : 'Copy failed',
                )}
              >
                Copy CSS variables
              </MenuItem>
              <MenuItem
                hint=".json"
                onSelect={pick(() => {
                  const t = theme()
                  download(`${slug(t.name)}.theme.json`, themeJson(t), 'application/json')
                  return 'Downloaded'
                })}
              >
                Download theme
              </MenuItem>
              <MenuItem
                hint=".css"
                onSelect={pick(() => {
                  const t = theme()
                  download(`${slug(t.name)}.css`, themeCssExport(t), 'text/css')
                  return 'Downloaded'
                })}
              >
                Download CSS
              </MenuItem>
              <div className="my-1 h-px bg-pg-line" />
              <MenuItem
                hint="URL"
                onSelect={pick(async () => {
                  const url = await shareUrl(playground.getState())
                  window.history.replaceState(null, '', url)
                  return (await copyText(url)) ? 'Link copied' : 'Link in address bar'
                })}
              >
                Copy share link
              </MenuItem>
              <MenuItem
                onSelect={() => {
                  close()
                  fileInput.current?.click()
                }}
              >
                Import theme file…
              </MenuItem>
            </div>
          )
        }}
      </Popover>
    </>
  )
}

export function EditorPanel() {
  const { canUndo, canRedo } = useHistory()
  return (
    <aside
      aria-label="Theme editor"
      className="flex h-full min-h-0 w-full flex-col bg-pg-panel lg:w-(--editor-w)"
    >
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-pg-line pr-2 pl-2.5">
        <ThemeName />
        <Button
          size="icon"
          aria-label="Undo"
          title={`Undo (${MOD}Z)`}
          disabled={!canUndo}
          onClick={() => playground.undo()}
        >
          <ArrowArcLeft size={14} />
        </Button>
        <Button
          size="icon"
          aria-label="Redo"
          title={`Redo (${MOD}⇧Z)`}
          disabled={!canRedo}
          onClick={() => playground.redo()}
        >
          <ArrowArcRight size={14} />
        </Button>
        <ExportMenu />
      </header>
      <div className="pg-scroll min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
        <PresetsSection />
        <PaletteSection />
        <TypographySection />
        <ShapeSection />
        <ColorsSection />
        <OverridesSection />
      </div>
    </aside>
  )
}
