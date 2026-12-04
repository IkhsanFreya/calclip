# Design System — Obsidian Precision Studio (`CalClip.IN / Clip.in`)

## Aesthetic Direction
- **Theme Mode:** Obsidian Dark default with calibrated Daylight Light mode (`html.light` + `color-scheme: light dark`).
- **Visual Language:** Precision non-linear editor (NLE) & creative workstation inspired by machined dark hardware (inspired by Linear, Raycast, and DaVinci clarity without visual cloning).

## Color Tokens
- **Canvas (`--bg-canvas`):** Dark `#080a0f` | Light `#eef2f6`
- **Primary Surface (`--bg-surface`):** Dark `#0e121b` | Light `#ffffff`
- **Elevated Core (`--bg-elevated`):** Dark `#141926` | Light `#f8fafc`
- **Hairline Border (`--border-hairline`):** Dark `rgba(255, 255, 255, 0.08)` / `slate-800` | Light `#cbd5e1`
- **Text Primary (`--text-primary`):** Dark `#f1f5f9` | Light `#0f172a`
- **Text Secondary (`--text-secondary`):** Dark `#94a3b8` | Light `#334155`
- **Primary Accent (`--accent`):** Dark `#22d3ee` (hover `#67e8f9`, ink `#041318`) | Light `#0284c7` (selected pills retain `#22d3ee` with `#020617` ink for >= 7:1 contrast)
- **Semantic Status:** Ready `#10b981` (Light `#047857`), Warning `#f59e0b`, Error `#f43f5e`

## Typography
- **Display / Section Headings (`font-display`):** `Space Grotesk` (bundled offline via `/font/SpaceGrotesk-Bold.ttf`), weight `700`, `letter-spacing: -0.025em`, `text-wrap: balance`.
- **UI & Body (`font-sans`):** `'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif` (clean humanist-geometric clarity, fixed `rem` scale with `1.125–1.2` step ratios).
- **Telemetry & Timecodes (`font-mono`):** `'JetBrains Mono', ui-monospace, monospace` paired with `font-variant-numeric: tabular-nums` exclusively for timecodes, percentages, file metrics, and code commands.

## Layout & Component Grammar
- **Bezel Surfaces (`.studio-bezel`, `.studio-panel`):** Outer machined container (`rounded-2xl` / `rounded-xl`, 1px hairline border + subtle top inner edge highlight `inset 0 1px 0 rgba(255, 255, 255, 0.05)`) without blurry outer ghost shadows.
- **Interactive Controls:** Unified `rounded-lg` buttons, tabs, and inputs with `150ms–200ms cubic-bezier(0.22, 1, 0.36, 1)` transitions, explicit `:hover`, `:active`, `:disabled`, and `:focus-visible` states.
- **Range Sliders:** Native `<input type="range">` styled via WebKit & Mozilla track/thumb pseudo-elements with `>= 3:1` focus indicator.
- **Responsive Shell:** Fixed `236px` desktop sidebar (`>= 768px`) collapsing cleanly into a compact top navigation bar (`md:hidden order-first`) below `768px` with zero horizontal overflow.
