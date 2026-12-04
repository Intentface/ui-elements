# The `--td-*` theme tokens

How a theme becomes pixels, in light and dark, and the constraints any new
token, colour or typography option must fit.

## The model

A **theme** is a small typed object (`ThemeDefinition`, `src/types/theme.ts`):
a colour palette, typography, spacing, shape, cards and images. It is not
CSS. It is the designer-facing input.

Those inputs compile into a flat set of **CSS custom properties named
`--td-*`**. Every widget reads only `--td-*` variables, never raw colours or
sizes. "Apply a theme" means "compute the values and set them on a wrapper";
everything inside follows through the cascade. There are no per-component
theme props and no theme object passed around at render time.

```text
ThemeDefinition ──resolve light or dark palette──▶ --td-* variables ──▶ widgets
```

## The tokens

**Colours** (differ by mode): `--td-primary` (default button and badge
fill), `--td-accent` (focus, links, selection, chart series), `--td-bg`
(the page), `--td-surface` (panel fill), `--td-text`, `--td-text-secondary`,
`--td-text-muted`, `--td-success`, `--td-warning`, `--td-danger`. Also
`--td-secondary` (the secondary badge's tint) and `--td-text-emphasis`.
`--td-field` is derived, not picked: of the page and the surface, the one the
text reads best on, which fills inputs, selects and checkboxes.
`--td-on-primary` is derived the same way: of the page and the ink, the one
that reads best on the primary fill, so a mid-blue button gets white text and
a pale one dark text, in either mode.
`--td-focus` is derived too: the accent where it stands 3:1 off the page,
else the ink, so the focus ring can be found under any accent.

**Typography**: `--td-heading-font`, `--td-body-font`, `--td-secondary-font`,
`--td-heading-weight`, `--td-body-weight`, and the sizes `--td-h1`, `--td-h2`,
`--td-h3`, `--td-body`, `--td-small`.

**Spacing and shape**: `--td-space` (the unit every padding, gap and margin
is drawn in, from a chip's to a card's: 0.25rem times the theme's `space`,
or its density's when `space` is not set),
`--td-control-h` (a button's, a field's height), `--td-corner`,
`--td-card-border-width`, `--td-shadow`, `--td-img-corner`, `--td-img-shadow`.

**Depth**: `--td-depth`, 0 (flat) to 1 (fully lit).

**Motion** (how content arrives, derived from the theme's one Motion knob,
`shape.motion`, 0 to 2, default 1): `--td-appear-duration` (160 + 240·m ms),
`--td-appear-distance` (how far a piece rises, 8·m px), `--td-appear-blur`
(2·m px), `--td-appear-stagger` (the delay between pieces, 40ms at most) and
`--td-appear-count` (how long a number counts up). At 0 the theme is still:
content only fades in. The defaults follow transitions.dev's.

A control's radius, the radius of something inside it and the focus ring are
not tokens: they are expressions over these, written once at the top of
`getViewComponentCSS()`.

**Levels.** A raised level is lighter, in both modes. The playground's
palette lifts the surface off the page; when the page is already white it
darkens the page instead, so cards stay white and readable. A card inside a
card is concentric with it: its corner is the outer corner less the padding
between them, but at least half of `--td-corner`, so a rounded theme stays
rounded where the padding is wider than the corner (the "Levels" block in
`getViewComponentCSS()`). Controls keep their own shape.

### Sizes are derived, not free

`--td-h1 … --td-small` come from one base size × a modular scale
(h1 = base × scale³, small = base ÷ scale, where the divisor stops at 1.25
so a steep ratio spreads the headings without shrinking captions and control
labels out of reach; `typeSizes()` in `shared/lib/view-theme.ts`). Typography
is two knobs plus families and weights: a designer changes the ratio, not
five sizes. Spacing
follows the Space setting and control height the density.

Each size has one job, so a panel reads at one size under its title: h1 for
the page title and a metric's number, h2 for a `Statement`, h3 for a card
title, body for everything a person reads (cells, column headers, group
labels, labels, descriptions, subtitles), and small only for marks about the
thing (a badge, a chip, a count, a time stamp, an axis, a caption, a
footnote). A label differs from its value in ink, not in size.

## Light and dark

Every theme renders in both modes. That is a requirement, not an option.

- A theme has a light palette (`colors`) and **sparse** dark overrides
  (`colorsDark`). A dark role left out, or set to `"derive"`, is computed
  from the light palette.
- Only colours (and the media overlay) differ between modes; typography,
  spacing and shape are emitted once.
- The playground generates a full dark palette from three seeds per mode
  (background, ink, accent); every role can then be overridden.

**A new colour token must define its dark behaviour**: a real dark value or a
sensible derivation, marked `darkScoped` in the token table. A colour added
without dark handling is the classic "right in one theme, wrong in the other"
bug.

## One source of truth

Everything above is driven by one table, `TD_TOKENS` in
`shared/lib/view-theme.ts`. Each row is a name, how it derives from the
resolved theme, and whether it varies by mode. From it:

```text
TD_TOKENS
  ├── emitTdTokens()           → the full --td-* set (light or dark)
  ├── emitTdDarkScopedTokens() → the mode-varying subset, for a dark island
  └── TD_TOKEN_NAMES           → the names the validator checks var() refs against
```

A token is a one-line concept: add a row and it is emitted in both modes
under every theme and known to the validator.

## Extending the system, cheapest first

1. **A token derived from existing inputs**: one row (a `--td-line-height`
   from typography, a `--td-caption` size).
2. **A new themed colour**: a field on the palette type, a light default, a
   dark value or derivation, and a `darkScoped: true` row.
3. **A new input dimension** (a control people set): the `ThemeDefinition`
   field, a value in each preset, the token row(s), and a control in the
   playground editor.

## Constraints

- **Tokens are the only API.** Components read `--td-*`, never hex, `white`,
  `black` or Tailwind palette colours. A colour outside a token can't be
  themed and can't adapt to dark.
- **Two modes, always.**
- **Names are a contract.** Token names are referenced by the widget CSS and
  by saved themes' component overrides. Adding is cheap; renaming or removing
  breaks themes.
- **Prefer derived over free knobs.** A few expressive inputs keep themes
  coherent and authoring simple.
- **Dark divergence is sparse.** Dark is overrides on top of a derivation,
  not a second theme.
