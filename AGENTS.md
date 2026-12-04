# Working in this repository

A themeable generative-UI component library on `@intentface/ui`, plus a
playground app. Read [docs/architecture.md](docs/architecture.md) before
changing a widget, a catalog component or a token.

## Commands

- `pnpm dev`: the playground on http://localhost:5173
- `pnpm typecheck`, `pnpm test`, `pnpm build`: run all three before calling a
  change done.
- `pnpm props`: rewrites `src/components/props.gen.json`, the widgets' props
  as the App UI reference lists them. Run it after changing a widget's props;
  a test fails while the file is behind the types.

## Rules

- **Colours go through `--td-*` tokens.** Never hex, `white`, `black` or
  Tailwind palette colours in a widget or renderer. Every colour must work in
  light and dark.
- **Space goes through `space(n)`.** Every padding, gap and margin in widget
  CSS is a multiple of `--td-space`, never a rem literal, so the theme's Space
  setting reaches it. Sizes (heights, icon boxes) stay fixed.
- **Widget CSS lives in `getViewComponentCSS()`** (`shared/lib/view-theme.ts`),
  nowhere else. A new token is one row in `TD_TOKENS`; mark `darkScoped` only
  for values that differ by mode.
- **The catalog is closed.** A catalog prop is a closed enum or plain data,
  never a colour, class name or code. A new component needs a catalog entry,
  a renderer in `RENDERERS`, an example in `GENUI_EXAMPLES`, and a row in
  `docs/composing-views.md`; the type checker and the tests enforce each.
- **`shared/` is React-free** and imports nothing from `src/` but `src/types`.
- **The playground preview must not subscribe to the theme.** It reads CSS
  variables; `src/playground/theme-styles.tsx` rewrites one stylesheet per
  frame. Editor controls subscribe with `usePlayground(selector)` to the
  smallest slice they show, and pass a `coalesce` key for continuous gestures
  so a drag is one undo step.
- **The playground is built from the widgets and wears the edited theme.**
  Its controls are `src/components/view` widgets (wrapped in
  `src/playground/ui/controls.tsx`), and its `--pg-*` tokens are aliases of
  `--td-*` (`src/index.css`). Never give the chrome a colour, font or radius
  of its own; if a control is missing, add it to the library as a widget.
- **Icons come from `@/components/icons`**, never from the icon package
  directly (the playground chrome is the exception).
- Prefer derived values over new free knobs; avoid `useEffect` where render
  logic or an event handler will do.
