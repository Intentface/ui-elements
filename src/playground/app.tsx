import * as React from 'react'
import {
  ArrowSquareOut,
  Columns,
  DeviceMobile,
  DeviceTablet,
  Monitor,
  Moon,
  SidebarSimple,
  Sun,
} from '@phosphor-icons/react'
import { UploadResolverProvider } from '@/components/genui/image'
import { ViewComponentStyles } from '@/components/genui/view-component-styles'
import { Tabs, TabsList, TabsTrigger } from '@/components/view'
import { cn } from '@/lib/utils'
import { EditorPanel } from './editor/editor-panel'
import { readShareHash } from './lib/export'
import { AppUi } from './preview/app-ui'
import { Chat } from './preview/chat'
import { ComponentList } from './preview/component-list'
import { Compose } from './preview/compose'
import { Dashboard } from './preview/dashboard'
import { ForAi } from './preview/for-ai'
import { type PreviewMode, ScrollRootContext } from './preview/surface'
import { SCOPE_ATTR } from './theme-styles'
import { playground } from './state/theme-store'
import { ThemeStyles } from './theme-styles'
import { Button, Segmented } from './ui/controls'
import { IntentfaceUIMark } from './ui/intentface-ui-mark'

/**
 * What the library draws: views a model composes, the chat around them, and
 * the interactive widgets an app is built from.
 */
const Section = {
  GenUi: 'genui',
  Chat: 'chat',
  App: 'app',
} as const
type Section = (typeof Section)[keyof typeof Section]

/** The pages of the Generative UI section. */
const Tab = {
  Components: 'components',
  Sample: 'sample',
  Compose: 'compose',
  Ai: 'ai',
} as const
type Tab = (typeof Tab)[keyof typeof Tab]

/** The pages of the App UI section. */
const AppTab = {
  Components: 'components',
  Screens: 'screens',
} as const
type AppTab = (typeof AppTab)[keyof typeof AppTab]

const WIDTHS = { fluid: null, tablet: 768, phone: 390 } as const
type Width = keyof typeof WIDTHS

/** A preference kept in this browser; falls back quietly where storage is off. */
function usePersistentState<T extends string>(key: string, initial: T, allowed: readonly T[]) {
  const [value, setValue] = React.useState<T>(() => {
    try {
      const saved = window.localStorage.getItem(key) as T | null
      return saved && allowed.includes(saved) ? saved : initial
    } catch {
      return initial
    }
  })
  const set = React.useCallback(
    (next: T) => {
      setValue(next)
      try {
        window.localStorage.setItem(key, next)
      } catch {
        // Not remembered; still applied.
      }
    },
    [key],
  )
  return [value, set] as const
}

/** The playground's stand-in for an upload store: every id draws the sample image. */
const resolveUpload = () => '/sample-image.svg'

const EDITOR_MIN = 320
const EDITOR_MAX = 600
const EDITOR_KEY = 'pg.editorWidth'

/**
 * The divider between preview and editor. Dragging writes the editor's width
 * straight to its style (no React render per pixel) and remembers it on release.
 */
function Divider({ target }: { target: React.RefObject<HTMLElement | null> }) {
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = target.current
    if (!el) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const startX = e.clientX
    const startWidth = el.getBoundingClientRect().width
    let width = startWidth
    el.dataset.resizing = ''
    const move = (ev: PointerEvent) => {
      width = Math.min(EDITOR_MAX, Math.max(EDITOR_MIN, startWidth - (ev.clientX - startX)))
      el.style.setProperty('--editor-w', `${width}px`)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      document.body.style.cursor = ''
      delete el.dataset.resizing
      try {
        window.localStorage.setItem(EDITOR_KEY, `${Math.round(width)}px`)
      } catch {
        // Not remembered.
      }
    }
    document.body.style.cursor = 'col-resize'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize editor"
      onPointerDown={onPointerDown}
      className="group relative z-10 -mx-1 hidden w-2 shrink-0 cursor-col-resize lg:block"
    >
      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-pg-line transition-colors group-hover:w-0.5 group-hover:bg-pg-accent group-active:w-0.5 group-active:bg-pg-accent" />
    </div>
  )
}

function savedEditorWidth(): string {
  try {
    return window.localStorage.getItem(EDITOR_KEY) ?? '380px'
  } catch {
    return '380px'
  }
}

/** The system's light or dark preference, live. */
function useSystemDark(): boolean {
  return React.useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia('(prefers-color-scheme: dark)')
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
    () => false,
  )
}

function useShortcuts() {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return
      // Text fields keep their own undo.
      const el = e.target as HTMLElement | null
      if (el?.closest('input:not([type=range]):not([type=color]), textarea, [contenteditable]')) return
      e.preventDefault()
      if (e.shiftKey) playground.redo()
      else playground.undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

function useShareLink() {
  React.useEffect(() => {
    let cancelled = false
    void readShareHash().then((shared) => {
      if (cancelled || !shared) return
      playground.importState(shared)
      // The theme is now saved locally; a clean URL keeps later edits honest.
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    })
    return () => {
      cancelled = true
    }
  }, [])
}

export function App() {
  const [section, setSection] = usePersistentState<Section>(
    'pg.section',
    Section.GenUi,
    Object.values(Section),
  )
  const [tab, setTab] = usePersistentState<Tab>('pg.tab', Tab.Components, Object.values(Tab))
  const [appTab, setAppTab] = usePersistentState<AppTab>(
    'pg.appTab',
    AppTab.Components,
    Object.values(AppTab),
  )
  const chat = section === Section.Chat
  const genUi = section === Section.GenUi
  const [mode, setMode] = usePersistentState<PreviewMode>('pg.mode', 'light', [
    'light',
    'dark',
    'split',
  ])
  const [width, setWidth] = usePersistentState<Width>('pg.width', 'fluid', [
    'fluid',
    'tablet',
    'phone',
  ])
  const [logoRun, setLogoRun] = React.useState(0)
  const [editor, setEditor] = usePersistentState<'open' | 'closed'>('pg.editor', 'open', ['open', 'closed'])
  const editorOpen = editor === 'open'
  const [index, setIndex] = usePersistentState<'open' | 'closed'>('pg.index', 'closed', ['open', 'closed'])
  const indexOpen = index === 'open'
  // The two panels fold from the two ends of the row under the header.
  const indexToggle = (
    <Button
      size="icon"
      aria-label={indexOpen ? 'Hide the index' : 'Show the index'}
      title={indexOpen ? 'Hide the index' : 'Show the index'}
      aria-expanded={indexOpen}
      aria-controls="pg-index"
      onClick={() => setIndex(indexOpen ? 'closed' : 'open')}
    >
      <SidebarSimple size={15} weight={indexOpen ? 'fill' : 'regular'} />
    </Button>
  )
  const editorToggle = (
    <Button
      size="icon"
      aria-label={editorOpen ? 'Hide the theme editor' : 'Show the theme editor'}
      title={editorOpen ? 'Hide the theme editor' : 'Show the theme editor'}
      aria-expanded={editorOpen}
      onClick={() => setEditor(editorOpen ? 'closed' : 'open')}
    >
      <SidebarSimple size={15} weight={editorOpen ? 'fill' : 'regular'} className="-scale-x-100" />
    </Button>
  )
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const editorRef = React.useRef<HTMLDivElement>(null)
  useShortcuts()
  useShareLink()

  const maxWidth = WIDTHS[width]
  const systemDark = useSystemDark()
  // The chrome wears the theme too, in the mode being previewed; side by
  // side, it follows the system.
  const chromeMode = mode === 'split' ? (systemDark ? 'dark' : 'light') : mode

  return (
    <UploadResolverProvider resolve={resolveUpload}>
      <ThemeStyles />
      <ViewComponentStyles />
      <div
        data-pg-app=""
        {...{ [SCOPE_ATTR]: chromeMode }}
        data-dark={chromeMode === 'dark' ? 'true' : undefined}
        className="flex h-full min-h-0 flex-col lg:flex-row"
      >
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center gap-3 border-b border-pg-line bg-pg-panel px-3">
            <div className="flex flex-1 basis-0">
            <a
              href="https://ui.intentface.com"
              target="_blank"
              rel="noreferrer"
              className="flex shrink-0 items-center gap-2 rounded-md px-1 py-1 text-pg-ink outline-none focus-visible:ring-2 focus-visible:ring-pg-accent"
              title="Built on @intentface/ui"
              // The mark draws itself once on load, and again when pointed at.
              onPointerEnter={() => setLogoRun((n) => n + 1)}
            >
              <IntentfaceUIMark key={logoRun} state="draw" size={22} speed={1.5} label="" />
              <span className="hidden text-sm font-semibold sm:block">UI Elements</span>
            </a>
            </div>
            <Tabs
              value={section}
              onValueChange={(v) => setSection(v as Section)}
              className="min-w-0"
            >
              <TabsList>
                <TabsTrigger value={Section.GenUi}>Generative UI</TabsTrigger>
                <TabsTrigger value={Section.Chat}>Chat UI</TabsTrigger>
                <TabsTrigger value={Section.App}>App UI</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex flex-1 basis-0 items-center justify-end gap-3">
            {(!genUi || tab !== Tab.Ai) && (
              <>
                <Segmented<Width>
                  label="Preview width"
                  value={width}
                  onChange={setWidth}
                  className="hidden md:inline-flex"
                  options={[
                    { value: 'fluid', label: <Monitor size={14} />, title: 'Fluid' },
                    { value: 'tablet', label: <DeviceTablet size={14} />, title: 'Tablet · 768px' },
                    { value: 'phone', label: <DeviceMobile size={14} />, title: 'Phone · 390px' },
                  ]}
                />
                <Segmented<PreviewMode>
                  label="Preview mode"
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: 'light', label: <Sun size={14} />, title: 'Light' },
                    { value: 'dark', label: <Moon size={14} />, title: 'Dark' },
                    { value: 'split', label: <Columns size={14} />, title: 'Light and dark side by side' },
                  ]}
                />
              </>
            )}
            <a
              href="https://ui.intentface.com"
              target="_blank"
              rel="noreferrer"
              className="hidden h-7 items-center gap-1 rounded-md px-2 text-xs text-pg-ink-3 hover:bg-pg-hover hover:text-pg-ink xl:flex"
            >
              @intentface/ui
              <ArrowSquareOut size={12} />
            </a>
            {editorToggle}
            </div>
          </header>
          {genUi && (
            <nav
              aria-label="Generative UI"
              className="flex h-11 shrink-0 items-center border-b border-pg-line bg-pg-panel px-3"
            >
              <div className="flex flex-1 basis-0">{tab === Tab.Components && indexToggle}</div>
              <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="min-w-0">
                <TabsList>
                  <TabsTrigger value={Tab.Components}>Components</TabsTrigger>
                  <TabsTrigger value={Tab.Sample}>Sample view</TabsTrigger>
                  <TabsTrigger value={Tab.Compose}>Compose</TabsTrigger>
                  <TabsTrigger value={Tab.Ai}>For AI</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="flex-1 basis-0" />
            </nav>
          )}
          {section === Section.App && (
            <nav
              aria-label="App UI"
              className="flex h-11 shrink-0 items-center border-b border-pg-line bg-pg-panel px-3"
            >
              <div className="flex flex-1 basis-0">{appTab === AppTab.Components && indexToggle}</div>
              <Tabs value={appTab} onValueChange={(v) => setAppTab(v as AppTab)} className="min-w-0">
                <TabsList>
                  <TabsTrigger value={AppTab.Components}>Components</TabsTrigger>
                  <TabsTrigger value={AppTab.Screens}>Screens</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="flex-1 basis-0" />
            </nav>
          )}
          <ScrollRootContext.Provider value={scrollRef}>
            <div
              ref={scrollRef}
              className={cn(
                '@container min-h-0 flex-1',
                chat || (genUi && tab === Tab.Compose) ? 'overflow-hidden' : 'pg-scroll overflow-y-auto',
              )}
            >
              {chat && <Chat mode={mode} width={maxWidth} />}
              {section === Section.App && appTab === AppTab.Components && (
                <ComponentList key="app" scope="app" mode={mode} width={maxWidth} indexOpen={indexOpen} />
              )}
              {section === Section.App && appTab === AppTab.Screens && (
                <AppUi mode={mode} width={maxWidth} />
              )}
              {genUi && tab === Tab.Components && (
                <ComponentList key="genui" mode={mode} width={maxWidth} indexOpen={indexOpen} />
              )}
              {genUi && tab === Tab.Sample && <Dashboard mode={mode} width={maxWidth} />}
              {genUi && tab === Tab.Compose && <Compose mode={mode} width={maxWidth} />}
              {genUi && tab === Tab.Ai && <ForAi />}
            </div>
          </ScrollRootContext.Provider>
        </main>
        {editorOpen && <Divider target={editorRef} />}
        <div
          ref={editorRef}
          inert={!editorOpen}
          data-closed={editorOpen ? undefined : ''}
          className="pg-editor h-[45vh] w-full shrink-0 border-t border-pg-line lg:h-full lg:w-(--editor-w) lg:border-t-0"
          style={{ '--editor-w': savedEditorWidth() } as React.CSSProperties}
        >
          <EditorPanel />
        </div>
      </div>
    </UploadResolverProvider>
  )
}
