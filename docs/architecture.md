# Architecture, and how to extend it

The contributor guide for the widgets, the generative-UI catalog and the
`--td-*` theme tokens. For the token model itself see
[theme-tokens.md](./theme-tokens.md); for what a model is told when it
composes a view see [composing-views.md](./composing-views.md).

## The big picture

```text
shared/lib/view-theme.ts              ← the --td-* token table + all widget CSS
  ├─ TD_TOKENS          → src/lib/theme-tokens.ts (themeToScopedTokens, darkPaletteTokens)
  ├─ TD_TOKEN_NAMES     → the theme validator's known tokens
  └─ getViewComponentCSS() → one shared <style>, in @layer td-base

shared/lib/genui/catalog.ts           ← the closed component catalog (zod props)
  ├─ show-ui-tool.ts    → the model-facing tool: description, schema, check
  └─ show-ui-starter.ts → the components documented inline in the tool

src/components/view/*.tsx             ← the themed widgets (Card, Tabs, Slider, …)
src/components/genui/                 ← one renderer per catalog component, built on the widgets
  └─ genui-view.tsx     → <GenUiView spec data />: reads a tree, draws it
src/components/chat/*.tsx             ← the chat UI: thread, message, steps, composer
src/components/app/*.tsx              ← the app's frame, records and widgets: shell, nav, tab strip, data grid, filter bar, agenda
src/playground/                       ← the theme editor app (not part of the library)
```

Nothing is generated and nothing runs in an iframe: the widgets are ordinary
React components and every visual value is a CSS custom property.

Two layers, deliberately separate:

- **The widgets** (`src/components/view`) are a themed component library you
  can use directly in your app.
- **The catalog** (`shared/lib/genui/catalog.ts`) is the subset a model may
  place. It is closed on purpose: props are zod schemas with closed enums
  (tones, gaps, sizes), never colours or class names, so anything a model
  composes draws in your theme.

## How a theme reaches the pixels

`ThemeDefinition` (palette, typography, spacing, shape) → `themeToScopedTokens`
→ a flat set of `--td-*` variables → set on a wrapper → every widget inside
reads them. Three ways to set them:

1. **`<ThemeScope theme={theme} mode="light|dark">`** puts the tokens inline
   on a `<div>` and compiles the theme's component overrides into a scoped
   `<style>`. Pass `inheritTheme` to `GenUiView` inside it.
2. **Plain CSS**: the playground's *Export → CSS variables* writes a `:root`
   (light) and a `[data-dark="true"]` (dark) block. Load it, put
   `data-dark="true"` on `<html>` (or any ancestor) for dark, and pass
   `inheritTheme`; no JavaScript theme at all.
3. **Nothing**: without `inheritTheme`, `GenUiView` adds `.genui-scope`, which
   carries `DEFAULT_THEME`'s tokens (light, and dark under a `.dark` ancestor).

`data-dark="true"` on any ancestor (or `.dark` with `.genui-scope`) also turns
on the widgets' dark lighting recipes (see Depth).

### The widget stylesheet

All `.td-*` widget CSS lives in `getViewComponentCSS()`. `GenUiView` injects
it once per document (`ensureViewComponentStyles`); it is ~110 kB, so it is
never rendered per instance. The stylesheet names the whole cascade-layer
order itself (`theme, base, components, utilities, td-base, td-components,
td-hooks`), so it beats Tailwind's preflight whichever loads first, and a
theme's component overrides (`td-components`) beat it.

For server rendering, inline `VIEW_COMPONENT_CSS` in the document head.

## Recipe: add a `--td-*` token

1. Add one row to `TD_TOKENS` in `shared/lib/view-theme.ts`:
   - `derive(ctx)`: how it is computed from the resolved theme.
   - `darkScoped: true` **only** if its value differs between light and dark
     (colours, overlays). Typography, spacing and shape stay off.
2. Use it: `var(--td-foo)` in `getViewComponentCSS()`, or in a component's
   Tailwind classes (`text-(--td-foo)`).

That row flows to the light emitter, the dark emitter and the validator. If
it is a new theme *input* (a knob), add the field to `ThemeDefinition`
(`src/types/theme.ts`), give the presets a value, and add a control to the
playground's editor (`src/playground/editor/`).

## Recipe: add a widget rule

Add or edit the block in `getViewComponentCSS()`. Widget `.td-*` rules live
**only** there.

## Recipe: add a catalog component

A widget is not automatically available to models.

1. Add the entry to `genUiCatalog` in `shared/lib/genui/catalog.ts`: its
   props (zod, closed enums), which props accept `{ "$data": … }` (`bind`),
   and how it reads as Markdown.
2. Add its renderer to `RENDERERS` in `src/components/genui/components.tsx`,
   built on the widgets. The map is typed against the catalog, so a missing
   renderer fails `tsc`.
3. Give it an example in `GENUI_EXAMPLES` (`src/components/genui/examples.ts`).
   Also typed against the catalog. The playground's component list and the
   tests draw from it.
4. If it fits, use it in `SAMPLE_VIEW` (`src/components/genui/sample-view.ts`),
   the composition the playground's *Sample view* draws. A tree is capped at
   40 elements and the sample is near the cap.
5. If a model should reach for it often, add it to `SHOW_UI_STARTER` in
   `shared/lib/genui/show-ui-starter.ts` so the tool description documents
   it inline. Document it in `docs/composing-views.md`.
6. Verify: `pnpm typecheck && pnpm test`.

A component that binds data needs a stand-in in `genui/ghost.ts`, or it waits
behind a plain block while its data loads.

## The chat UI

`src/components/chat` is the conversation around the views: `Thread` (the
scrolling column and the docked composer), `Message` (a user bubble, the
model's answer, its actions, sources and files), `Steps` and `Reasoning`
(what the model did before it answered), `Composer` (the editor with `@` and
`/` command lists, attachments, and the model's questions through
`Composer.AskUser`), `Mention` and `Markdown`.

- **Behaviour is `@intentface/ui`'s.** Scroll following, the editor, the
  command lists, the question flow and every ARIA role live in the headless
  primitives. These files add class names and icons, nothing else; their
  parts and props follow the primitives' (see ui.intentface.com), as compound
  components: `<Message role="user"><Message.Content>…`.
- **The look is `.td-chat-*`**, in `getViewComponentCSS()` with the other
  widgets, on the same tokens: no colour, corner or space of its own.
- **Nothing is portaled to the body.** A theme set by `ThemeScope` lives on
  a wrapper, and a popup outside it would lose its tokens. The composer's
  panel sits in the composer's own box (`anchor={false}`), and the selection
  bar is portaled into the thread.
- **Icons in messages are keys.** A mention or a command names its icon by a
  string, so it survives being saved; the host passes what each key draws
  (`<Composer icons={…}>`, `<Message.Text icons={…}>`).
- **A view in an answer is `GenUiView`** inside `Message.Content`, with
  `streaming` true while the tool call's input arrives.

The playground's *Chat UI* section (`src/playground/preview/chat.tsx`) shows
them at work with scripted replies (`chat-script.ts`): there is no model
behind it.

## App UI

The playground's *App UI* section is the interactive widgets (buttons,
fields, selects, sliders, switches, dialogs). *Components* lists each one,
from the specimens in `src/components/genui/control-specimens.tsx` (the
groups in `APP_GROUPS`; the read-only specimens stay with the catalog under
Generative UI). *Screens* (`src/playground/preview/app-ui.tsx`) composes
them into small apps of the kind a model builds inside a product (a scenario
planner and a resource planner in `screens.tsx`, a kanban board in
`kanban.tsx`), beside one
whole workspace (`crm.tsx`), so a theme can be judged on controls at work. The screens hold their state in
React and do nothing outside themselves.

Each App UI tile and screen replays coming in, as a catalog tile does
(`preview/app-replay.tsx`). What comes in to an app's widget is its data,
not a view a model wrote, so *streaming in* stands it as its whole skeleton
(`Ghost whole`) and lands its pieces in the order they are laid down in
(`written`, the share of its text written so far), each coming in over its
mark as a streamed view's content does, at the pace its data's JSON would be
written at; *waiting for its data* holds the skeleton until the
data lands; *arriving* plays `arrive`. A specimen or screen that is drawn
from data names it (`data` on the specimen, `*_DATA` beside the screen), and
its tile shows it as JSON. The controls are **not** in the
catalog: how a model's view names state and actions differs per app, so no
interaction model is fixed here. An app that wants a model to place controls
adds catalog entries for them together with its own state and actions.

### The app's frame and records

`src/components/app` is what a whole app stands in, each a look over a
headless part, as the chat UI is:

| Component | Headless part | What it is |
| --- | --- | --- |
| `Shell` | `@intentface/ui/shell` | A sidebar that collapses, floats out from the edge and drags wider, beside the page |
| `Nav`, `NavTree` | `@intentface/ui/nav` | Rows and nesting groups; `guide` draws the indent, a rail or branches. `NavTree` draws a file list from data |
| `TabStrip` | `@intentface/ui/tabs` | Open documents: tabs the app adds and closes. With `peek`, hovering a tab floats `TabStrip.Preview` |
| `DataGrid` | TanStack Table | Rows that are sorted, picked and opened, columns that resize, any content in a cell |
| `FilterBar` | none | A chip per condition, edited through `Menu`, `Combobox` and `Popover`. The filters are plain data; `applyFilters` narrows rows with them |
| `Kanban` | none | Columns of cards moved by the pointer: the card lifts, the others slide aside, the board scrolls at its edges, and the card settles into the gap. The app draws each card and is told where it was let go (`onMove`) |
| `Agenda` | none | A small calendar: a strip of the week's days over the picked day's events, each a row in its kind's colour. `detail` draws what opens beside a pressed event. Its days are a `ToggleGroup` |

Three widgets they are built on live with the others in
`src/components/view`, over Base UI: `Menu` (actions, tick and radio items,
submenus), `Combobox` (a select with a search field, one value or several)
and `Popover`.

- **Floating surfaces keep their theme.** A menu has to leave the layout to
  escape clipping, and a body portal would lose a `ThemeScope`'s tokens. So
  `useThemeHost` (`view/theme-portal.ts`) gives each theme scope one host
  element on the body that mirrors the scope's `data-*` attributes and inline
  tokens, and every floating surface portals into it. With the tokens on the
  document root there is no scope and no host. This is the rule for anything
  new that floats; the chat's in-place panel predates it.
- **The shell's layout is CSS.** The sidebar is out of flow and a gutter
  holds its place; its width is `--shell-sidebar-width` and its drag range
  is its `min-width` and `max-width`. The root fills its container, so give
  it a height, or `position: fixed; inset: 0` for a window.
- **`TabStrip` is not `Tabs`.** `Tabs` (a widget) is a fixed set of views
  inside a page, an ARIA tablist. `TabStrip` is a toolbar of disclosures
  whose collection changes and where no tab may be open.
- **`DataGrid` is not `DataTable`.** The catalog's `DataTable` is read-only
  and written by a model as data. `DataGrid` takes column definitions with
  functions (`value`, `cell`), so it is an app's component and stays out of
  the catalog. Keep its `columns` array stable (module scope or a memo).
- **Rows in a nav are not links.** Compute `active` from your router and
  pass the link through `render`.
- **One event in full is a `Card`, not a component of its own.** `Card` has
  the parts for it: `CardMedia` (a picture across its head), `CardHero` (a
  tile for an icon or a day, astride the picture's edge), `CardHeader`,
  `CardContent` and `CardFooter` (its buttons). The *Card* specimen composes
  an event from them; the playground shows it in the catalog `Card`'s tile,
  since a specimen named as a catalog component is that component and gets no
  entry of its own. Before adding a card-shaped component, add the missing
  part to `Card`.
- **One pick of several slides.** A `ToggleGroup` of `type="single"` has one
  raised face that slides to the pick, as `Tabs` does; both use
  `view/slide-indicator.ts`. The face is lit by the theme's depth, so
  anything built on the group (the agenda's days, the playground's
  selectors) gets both.
- **`Agenda` is not `Calendar`.** The catalog's `Calendar` is a month or a
  week of hours, read-only, written by a model as rows. `Agenda` is a widget
  for a sidebar or a dashboard that the reader steps through and presses.
  Both read dates with `shared/lib/genui/calendar.ts`, so a bare day
  (`2026-03-14`) is that day wherever the reader is.

Their specimens are `src/components/app/specimens.tsx` (the playground lists
`Agenda` under Generative UI, beside `Calendar` and `CalendarEvent`, and the
event `Card` with the catalog's `Card`; neither composition is in the catalog); the *CRM workspace*
screen (`src/playground/preview/crm.tsx`) composes the frame and the records.

## Stamps: what a theme's overrides can target

`data-td-component` (+ `data-td-variant`) is stamped on individual widgets;
the vocabulary is `shared/lib/component-vocabulary.ts`. A theme's
`components` map is keyed `component[-variant][-state]`
(`button-default-hover`) and compiled into `@layer td-components`. Extend a
vocabulary row and its stamp together, or the override styles nothing.

## How a control is sized and shaped

Every control reads the same few rules, declared at the top of
`getViewComponentCSS()`, so they change in one place:

- **Height** is `--td-control-h`, set by the theme's density. Spacing is a
  multiple of `--td-space` (`space(n)`), set by the theme's Space (or its
  density when Space is left out), in every widget, not only controls.
- **Radius** is `R_CONTROL`: the theme's corner, never more than half the
  control's height, so a round theme makes pills of buttons without making a
  lozenge of a textarea.
- **A rounded thing inside a rounded thing** takes `inner(gap)`: the outer
  radius less the gap between them, so the two curves share a centre. The
  same radius on both always looks wrong: the inner corner bulges.
- **Focus** is `FOCUS` (a ring that stands off the control) or, for fields,
  `FIELD_FOCUS` (a ring that hugs the border). Every control has one. Its
  colour is `--td-focus`: the accent where it stands 3:1 off the page, else
  the ink, and always solid.
- **Hover and press** mix a face with the ink behind it; they never fade it
  with `opacity`, which lets the surface through and reads as disabled.
- **A value that changes moves to its new self.** Text that shows a value
  (a figure, a total, a count) is a `Count` (`view/count.tsx`): a number in
  the same words counts from what is shown to what it now is, picking up
  mid-count when it changes again, so a value under a dragged slider
  follows without a jump; any other change crossfades. `arrive` counts up
  with the same tween from zero, so a value coming in and a value changing
  live are one motion. Don't write a changing value as bare text.
- **Washes and lines** (`WASH`, `LINE`) are mixed from the theme's ink over
  whatever is behind them, so a tile stands clear on the page, on a card and
  in a dark section alike. Don't swap one for a surface token.
- **A label is centred on its ink, not its line box.** A line box keeps
  room for descenders a label rarely has, so by the font's metrics the words
  sit high or low in a control. `.td-ink` trims a label's box to the
  capitals' top and the baseline (`text-box: trim-both cap alphabetic`), and
  the control centres that. The trim applies to a block, not to a flex box,
  so the words need a box of their own: `inked(children)` (`view/ink.tsx`)
  wraps them in `Button`, `Toggle` and `Badge`; elsewhere give the label
  span the class. A label that ends in an ellipsis uses `INK_CLIP`, which
  clips sideways only. Where the trim is not supported the line box is
  centred, as before; never let a control's height depend on the trim.

## Accessibility

What a widget shows, it also says, and what a pointer can do, a keyboard can.

- **A name for everything that takes focus.** An icon-only control needs an
  `aria-label`; `Checkbox`, `Switch`, `Select`, `Combobox` and `RadioGroup`
  take the `id` and `aria-*` props a `Field` wires in. A decorative icon is
  `aria-hidden="true"`; the icon set does not hide itself.
- **Colour is never the only word.** A tone that is only a colour or an icon
  is said too (`ToneWord` in `genui/said.tsx`), a link that leaves the page
  says so (`NewTab`), and a state has its ARIA attribute (`aria-current`,
  `aria-pressed`, `aria-expanded`, `aria-sort`).
- **Announce what changed, not what is there.** A `Callout` is a `note`: an
  `alert` interrupts, and is for something that just went wrong. A count
  that follows a search and a "Copied" are a `status`.
- **Keyboard patterns are the platform's.** `Tabs` and `RadioGroup` have one
  tab stop and move by arrow keys; `Dialog` (over Base UI) holds focus and
  returns it. A control that removes itself hands focus on.
- **A box that scrolls is a stop while it scrolls** (`view/scroll-region.ts`),
  so a wide table's far columns can be reached without a pointer.
- **A pointer gets 24px.** A smaller mark keeps its size and takes a larger
  hit area (`::before`).
- **A list drawn without markers keeps `role="list"`.**
- **Reduced motion and forced colours** each have a block in
  `getViewComponentCSS()`; a new animation or a state shown only by a
  background needs a line in them.

## Depth

One number, `--td-depth`, from 0 (flat) to 1 (fully lit); a theme sets it as
`shape.depth`.

- **It lights what is raised and draws edges.** `LIGHT` and `EDGES` are the
  two ramps: the lighting grows over the whole range, the edges are fully in
  by half-way (an edge that is nearly there reads as a rendering fault). Every
  term of every depth shadow is multiplied by one of them, so at 0 they are
  all transparent.
- **Edges are rings drawn with `box-shadow`**, not borders: they take no
  layout space and stack with the lighting in one declaration.
- **Three roles.** Raised (something to press: a highlight on its top edge, a
  face a touch lighter at the top, a small drop). Panel (sits on the page: an
  edge and a lit top, never a drop). Sunk (a track or a tray: shaded under
  its top edge).
- **Dark has its own lighting.** A shadow does not show on a dark ground, so
  each role has a dark recipe of faint light rings, applied under
  `[data-dark="true"]`. Use the `lit()` helper so a new rule gets both.

## Motion

Motion lives in `getViewComponentCSS()` and `src/index.css`, on the motion
tokens (`--duration-*`, `--ease-*`, `--blur-*`), each written with its value
as a fallback. The theme's `--td-appear-*` tokens time content arriving.

- **A view opening draws still.** Motion answers something: a tab picked, a
  section opened. Entrance animations are gated on that (`data-switched`,
  `data-touched`), not on mount.
A generated component goes through three states, and each has its own
motion. A reader never sees a streamed component before it is first drawn,
so none of them animates from nothing.

- **Being written: a skeleton of itself that fills in.** While `streaming`
  is true, each node sits in a slot (`.genui-slot`). As soon as its kind is
  written, the node is drawn as itself, with the props written so far plus
  stand-ins derived from its catalog schema (`ghostProps` in `ghost.ts`: the
  plainest value each prop's schema accepts, repaired until it parses). Each
  stand-in word carries an invisible marker (U+2063), and `Ghost` in
  `ghost-bars.tsx` masks only the text that holds one: one bar per measured
  line of text, and one block per picture, drawing, control or chip still
  standing in. Written text shows as it streams, so the skeleton is the real
  layout and fills in place (skullet's approach). Charts and other drawings
  return nothing until their data is written. Before its kind is known, a
  node waits as a plain placeholder.
  - **Where children stand.** Containers that lay children side by side
    (`Grid`, `Split`, a horizontal `Stack`) give every named child a
    placeholder at once, so the columns never reflow. Vertical containers
    show only the children written so far (or the first one, if none is),
    so a column grows at its foot.
  - **Growth is instant; only shrinking eases.** A slot that gets taller is
    that height at once. One that gets shorter eases its bottom margin from
    the difference to zero (`ease` in `genui-view.tsx`, 260 to 480ms by
    distance), so what follows moves smoothly.
  - **Landing is quiet.** A node that lands over its part-drawn ghost
    (`data-filled`) neither blurs nor fades: its marks fade out
    (`td-mark-leave`) and its headline numbers count up. A node that lands
    whole in one frame comes into focus (`t-genui-focus`) while a copy of
    its placeholder fades over it.
  - **Height memory.** Slot heights are remembered only under `memoryKey`,
    and the height of each kind only within one view.
  - **One shimmer.** Every skeleton runs one shimmer, a highlight sweeping
    across the page (`@property --td-shimmer`, set on the containers and
    timed from the document's clock), so separate skeletons sweep together
    as one surface. The highlight comes from the theme's surface, or its ink
    in dark mode.
  - A node redraws only when its signature (its props and subtree) changes.
    When a stream ends unfinished, skeletons go and nothing replaces them.
- **Waiting for data: the same skeleton, whole.** A node whose bindings have
  not resolved is drawn with stand-in data and masked the same way, so it
  waits at exactly its size. When the data lands, its content arrives
  (`.genui-arrive`).
- **Content arriving.** `arrive()` in `arrive.ts` works on the drawn DOM, so
  every component gets it without code of its own. Numbers a renderer marks
  with `data-count` count up from zero in their own format (`countText`) and
  pop in (transitions.dev's number pop-in), in tabular figures so they keep
  their width. Text and pictures come in piece by piece in reading order:
  fade, rise and blur, staggered. It plays when data lands, when a streamed
  node lands (numbers only), and on a view rendered with `enter`; never on a
  view that merely opens. Its timing comes from the theme's motion tokens
  (`--td-appear-*`, see theme-tokens.md).
- **Height without measuring.** A collapsible body stays mounted and its grid
  row tweens `0fr ↔ 1fr`.
- **Reduced motion keeps fades** and drops anything that travels or blurs.

## Host hooks

The library has no app dependencies; where it needs the host, it asks:

| Need | Hook |
| --- | --- |
| Show an uploaded picture (`upload:<id>`) | `<UploadResolverProvider resolve={(id) => url}>` (`genui/image.tsx`) |
| Report a node that failed to draw | `<GenUiView onNodeError={…}>` (defaults to `console.error`) |
| Tell the reader a copy failed | `setNotifier({ error })` (`src/lib/notify.ts`) |
| Remember list sizes between opens | `<GenUiView memoryKey={id}>` (localStorage) |
| Icons | `src/components/icons/index.ts` (re-exports Phosphor; swap the set here) |

## Invariants

- All component colours go through `--td-*`, so widgets work in light **and**
  dark, under any theme.
- Widget `.td-*` rules live only in `getViewComponentCSS()`.
- A view never carries colours, class names or code; anything it can draw is
  a catalog entry.
- The playground never re-renders the preview on a theme change: it rewrites
  one stylesheet (`src/playground/theme-styles.tsx`). Keep preview components
  free of theme subscriptions.
- The playground dogfoods the library: its controls are the widgets, and its
  chrome tokens (`--pg-*`) alias `--td-*` on a themed root, so the editor
  wears the theme being edited.
