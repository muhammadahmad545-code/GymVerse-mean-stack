# GymVerse design system

How the site looks and moves. New screens should use these, not new values.

## Colour

| Use | Value |
|---|---|
| Accent (volt lime) | `#c6fa28` (`brand-500`, `--volt`) |
| Text on lime | `#0a0b09` (`--on-volt`) |
| Page, deepest | `rgb(9 10 9)` (`ink-50`) |
| Raised surface | `rgb(17 19 16)` (`--surface`) |
| Text, strongest to quiet | `ink-900`, `ink-700`, `ink-500` |
| Lines | `ink-200`, `ink-300` |
| Success, warning, danger | the `--text-green/amber/red` and `--tint-*` pairs |

The `.whiteboard` class flips the same names to a light theme (the workout board and print).
Plate colours (red, blue, yellow, green) are only for weight plates and category dots.

## Type

One display family and one body family.

- **Saira** (variable width): `.display` is 900 weight, 62% width, capitals, line height 0.92. `.narrow` is for big figures.
- **Barlow**: body text and forms.
- `.kicker` is the small spaced label above a section heading.

## Shape and space

- Pills for buttons and chips. Panels use a 1.25rem radius (`--radius-panel`), inputs and small cards use smaller Tailwind radii.
- `.page` sets the width and side padding.
- Floating things (menus, search, drawer, notices) use `--shadow-pop` and a 1px light border.

## Motion

| Token | Value | For |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | everything that arrives |
| `--dur-fast` | 0.2s | colour and opacity on hover |
| `--dur-med` | 0.45s | menus, markers, drawer |
| `--dur-slow` | 0.8s | headlines, sweeps of light |

Every movement must stop for `prefers-reduced-motion`, and mouse effects only run with a fine pointer.

## Parts

| Need | Use |
|---|---|
| Section or page headline | `<app-words text="…" />` |
| A number that changes or counts up | `<app-flow [value]="n" />` |
| Notice after an action | `Toasts.success()` / `.error()` |
| Menu | Angular CDK Menu (see `layout/account-menu.ts`) |
| Filters on a list | `<app-filter-sheet>` |
| Confirm a destructive action | the dialog service in `shared/dialog.ts` |
| Menu, tab or switch marker | `appSlide` |
| Light on a card under the mouse | `appSpotlight` |
| Card that leans in 3D | `appTilt` (picture cards only) |
| Main action | `.btn-go` (large) or `.btn-primary` |
