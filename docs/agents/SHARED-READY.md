# Shared brand pieces - READY

Owner: account settings agent. Status: ready to import. `npx tsc --noEmit` and `npx eslint src/components/brand src/app/layout.tsx` both pass with no output.
These APIs are stable. Any change will be recorded in this file first.

## Global wiring already done

- `src/app/layout.tsx` imports `@/styles/tokens.css`, so every `--bx-` variable is available on every route. No other change to the root layout besides removing `maximumScale` and `userScalable` (zoom is allowed again, WCAG 1.4.4).
- Dark is the default. Light applies when `<html data-theme="light">` (or any ancestor element with `data-theme="light"`).
- The root layout does not set `data-theme`. Render `<ThemeScript />` in your layout so the remembered theme applies before paint.

## Imports

```ts
import {
  AppHeader,
  Wordmark,
  ThemeToggle,
  ThemeScript,
  HeaderIconLink,
  headerIconButtonClass,
  applyTheme,
  readTheme,
  THEME_STORAGE_KEY,
  type Theme,
  type AppHeaderProps,
} from "@/components/brand";
```

Individual files are also importable: `@/components/brand/AppHeader`, `@/components/brand/Wordmark`, `@/components/brand/ThemeToggle`, `@/components/brand/ThemeScript`, `@/components/brand/HeaderIconButton`, `@/components/brand/theme`.

## Components

### `Wordmark` (server or client)

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `width` | `number` | `120` | Height follows 120:13, so 120 gives 120 x 13 |
| `className` | `string` | - | |
| `title` | `string \| null` | `"Bastion"` | Accessible name. `null` hides it from assistive tech (use when the parent link already has a label) |

SVG, drawn in `currentColor`. Inside `AppHeader` it takes `var(--bx-wordmark)`: `#ffffff` dark, `#171A20` light.

### `AppHeader` (server component)

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `section` | `string` | - | Optional label after the wordmark, for example `"COMMAND DASHBOARD"`. Rendered uppercase, mono, wide tracking, hidden below 640 px |
| `right` | `ReactNode` | - | Right-aligned slot for theme, region, profile and similar controls. 16 px gap |
| `homeHref` | `string` | `"/dashboard"` | Wordmark link target. Link has `aria-label="Bastion home"` |
| `className` | `string` | - | Added to the `<header>` |

Geometry: height `var(--bx-header-h)` (92 px), horizontal padding `var(--bx-gutter)` (48 px), 1 px bottom border `var(--bx-border)`, background `var(--bx-bg)`. Wordmark is the first focusable element. Below 640 px the header is 64 px high with 20 px padding.

Example:

```tsx
<AppHeader
  section="COMMAND DASHBOARD"
  right={<><ThemeToggle /><HeaderIconLink href="/account" label="Account settings">{icon}</HeaderIconLink></>}
/>
```

### `ThemeToggle` (client component)

Props: `className?: string`. A 32 px moon button. Toggles `data-theme` on `<html>` and stores the choice in `localStorage["bx.theme"]` (remembered per device). Has `aria-pressed` and an action label.

### `ThemeScript` (server component)

Props: `nonce?: string`. Inline boot script that applies the stored theme before first paint. Under the strict CSP (account and auth routes) pass the nonce from the `x-nonce` request header. Routes outside the strict CSP (dashboard, console) can omit it.

### `HeaderIconLink` and `headerIconButtonClass`

`HeaderIconLink({ href, label, children, className? })` renders a 32 px round icon link with focus ring. `headerIconButtonClass` is the same class for your own `<button>` elements.

### `theme.ts` helpers

`type Theme = "dark" | "light"`, `THEME_STORAGE_KEY = "bx.theme"`, `readTheme(): Theme`, `applyTheme(theme: Theme): void`.

## CSS variables (`src/styles/tokens.css`)

Colour tokens (values dark / light):

| Variable | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bx-bg` | `#070b0d` | `#ffffff` | Page background |
| `--bx-surface` | `#0b1114` | `#f7f9f9` | Panels and cards |
| `--bx-surface-2` | `#121c20` | `#f1f4f4` | Active nav item, hover fill |
| `--bx-surface-hover` | `#10181b` | `#f4f6f6` | Subtle hover |
| `--bx-border` | `#18252b` | `#e3e8e8` | Hairlines, panel borders |
| `--bx-border-strong` | `#2b3b41` | `#c9d1d1` | Inputs, dividers that must be visible |
| `--bx-text` | `#eef4f3` | `#171a20` | Primary text |
| `--bx-text-muted` | `#8f9a9e` | `#5a6468` | Secondary text (7.0:1 dark, 6.2:1 light) |
| `--bx-wordmark` | `#ffffff` | `#171a20` | Wordmark |
| `--bx-accent` | `#5fe3c8` | `#0e7c6b` | Teal accent, progress, links (light 5.1:1 on white) |
| `--bx-accent-strong` | `#7eeed6` | `#0a6457` | Accent hover |
| `--bx-accent-border` | `#2f5a52` | `#171a20` | Outlined buttons |
| `--bx-on-accent` | `#04201a` | `#ffffff` | Text on accent fill |
| `--bx-success-bg` | `#0f2a24` | `#e5f4ef` | "Verified" badge fill |
| `--bx-success-fg` | `#73d4bc` | `#237264` | "Verified" badge text |
| `--bx-danger` | `#c4513a` | `#c4513a` | Destructive fill and border |
| `--bx-danger-fg` | `#e88a76` | `#a63d28` | Destructive text |
| `--bx-on-danger` | `#ffffff` | `#ffffff` | Text on danger fill (6.2:1) |
| `--bx-focus-ring` | `#5fe3c8` | `#0e7c6b` | Focus outline colour |
| `--bx-scrim` | `rgba(4,6,8,.55)` | `rgba(255,255,255,.55)` | Overlay backdrop |
| `--bx-shadow-overlay` | dark shadow | light shadow | Side panels |

Theme-independent tokens:

| Variable | Value |
| --- | --- |
| `--bx-font-sans` | Geist Sans with system fallbacks |
| `--bx-font-mono` | Geist Mono with system fallbacks |
| `--bx-header-h` | `92px` |
| `--bx-gutter` | `48px` (left margin of wordmark and nav column) |
| `--bx-nav-w` | `219px` |
| `--bx-main-x` | `308px` (left edge of main column at 1440 px) |
| `--bx-main-w` | `600px` |
| `--bx-panel-w` | `361px` |
| `--bx-radius-sm` / `--bx-radius` / `--bx-radius-lg` | `4px` / `8px` / `12px` |
| `--bx-text-xs` / `-sm` / `-md` / `-lg` / `-xl` / `-2xl` | `11` / `13` / `14` / `18` / `20` / `32px` |
| `--bx-focus-width` / `--bx-focus-offset` | `2px` / `2px` |
| `--bx-ease` / `--bx-duration` | `cubic-bezier(0.2,0,0,1)` / `120ms` (0 ms under reduced motion) |

Focus ring convention: `outline: var(--bx-focus-width) solid var(--bx-focus-ring); outline-offset: var(--bx-focus-offset);` on `:focus-visible`.
