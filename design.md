---
name: Linkly
description: Conversation infrastructure for teams that run on calls
colors:
  ink: "#0A0A0A"
  ink-raised: "#111313"
  clean-white: "#F5F5F5"
  soft-blue: "#94A9BF"
  muted-blue: "#7182A1"
  soft-cyan: "#8EA3BC"
  atmospheric-purple: "#8967A4"
  mineral: "#98A59D"
  sage: "#596157"
  rule: "rgba(245,245,245,.16)"
  signal-blue: "#94A9BF"
  signal-cyan: "#8EA3BC"
  signal-purple: "#8967A4"
  signal-deep: "#251333"
  hero-bg: "#0D1113"
  cta-bg: "#101421"
  capabilities-bg: "#111313"
  stats-bg: "#101216"
  teams-bg: "#101216"
  faq-bg: "#111313"
typography:
  display:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "clamp(3.6rem, 8vw, 8.8rem)"
    fontWeight: 400
    lineHeight: 0.86
    letterSpacing: "-0.045em"
  body:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.03rem"
    fontWeight: 400
    lineHeight: 1.75
    letterSpacing: "normal"
  label:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "0.68rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.14em"
rounded:
  none: "0px"
  signal: "0px"
spacing:
  section-desktop: "7rem"
  section-mobile: "5.5rem"
  container-max: "96rem"
  container-padding: "1.25rem"
components:
  signal-button:
    backgroundColor: "{colors.soft-blue}"
    textColor: "{colors.ink}"
    rounded: "0px"
    padding: "0.75rem 1.1rem"
  ghost-button:
    backgroundColor: "transparent"
    textColor: "{colors.clean-white}"
    rounded: "0px"
    padding: "0.75rem 1rem"
  signal-card:
    backgroundColor: "{colors.ink-raised}"
    textColor: "{colors.clean-white}"
    rounded: "0px"
    padding: "1.5rem"
---

# Design System: Linkly

## Overview

**Creative North Star: "The Signal Console"**

The visual language is a near-black ink canvas with clean off-white editorial type and a disciplined blue/purple signal system. Purple appears as a soft atmospheric undertone rather than a primary action color. Layouts use an asymmetric rail-and-canvas structure rather than a centered SaaS template. Thin rules, event-log labels, live dots, sparse orbital traces, and a real-time React Three Fiber Silk field make the system feel active without resorting to decorative neon.

The system combines editorial warmth with operational precision: human language up front, machine-readable signals underneath. The Silk field is the approved atmospheric layer; signal canvasses are a separate product-visualization layer.

**Key Characteristics:**
- Near-black ink canvas (#0A0A0A) with clean off-white editorial type (#F5F5F5)
- Disciplined blue (#94A9BF) and purple (#8967A4) signal system
- Asymmetric rail-and-canvas layout structure
- DM Serif Display for headlines, Manrope for body, IBM Plex Mono for labels
- Thin hairline rules, live status dots, event-log typography
- No decorative neon, no glass effects, no gradient text

## Colors

The palette is a near-black ink canvas with a disciplined blue/purple signal system. Purple carries atmosphere and emphasis; blue carries action, telemetry, and graph movement. Green is avoided as a primary interface accent.

### Primary
- **Ink** (#0A0A0A): Primary canvas, footer background, and deepest surface
- **Clean White** (#F5F5F5): Primary editorial copy, light section backgrounds, and the dominant text color

### Secondary
- **Soft Blue** (#94A9BF): Primary action color, live state indicators, progress, and signal buttons
- **Atmospheric Purple** (#8967A4): Silk field, funnel stages, and rare emphasis — used sparingly as atmosphere, not as primary action

### Tertiary
- **Soft Cyan** (#8EA3BC): Secondary telemetry, links, response metrics, and ghost button hover
- **Mineral** (#98A59D): Secondary copy on dark surfaces, body text on capability cards
- **Sage** (#596157): Metadata, tertiary copy, inactive state, and section rail labels

### Surfaces
- **Ink Raised** (#111313): Panels, diagrams, dashboard surfaces, capability cards
- **Hero BG** (#0D1113): Funnel chart panels and hero chart backgrounds
- **Stats BG** (#101216): Stats band and teams section backgrounds
- **CTA BG** (#101421): Final CTA section background

### Dividers
- **Rule** (rgba(245,245,245,.16)): Hairline separators and panel borders

## Typography

Three typefaces form a clear hierarchy: editorial display, operational body, and technical utility.

### Display
DM Serif Display (400 weight, normal + italic) — used for headlines and large pull quotes. Tight tracking (-0.045em), clamp-based responsive sizing from 3.6rem to 8.8rem. Italic is used for human counterpoint in headlines.

### Body
Manrope (400–800 weight) — body copy at 14–18px, generous line-height (1.75). 700–800 for actions and buttons. Clean, geometric sans-serif that balances the editorial serif.

### Utility
IBM Plex Mono (400–500 weight) — all-caps labels, live status, IDs, metrics, and code examples at 10–12px. Expanded letter-spacing (0.14em). Used for section eyebrows, KPI values, and system labels like "LIVE / CAMPAIGN_04".

## Layout

The page is organized around a persistent conceptual signal rail. Desktop sections use a 12-column grid, but the main content intentionally shifts between left-anchored copy and right-anchored canvases. Content should have a visible edge, offset, or hanging label; avoid repeated full-width centered blocks.

### Spacing
- Section padding: 7rem–10rem on desktop, 5.5rem–7rem on mobile
- 4px base unit
- Container max-width: 96rem with responsive padding (1.25rem → 1.75rem)

### Structure
- Hero: full viewport height minus topbar, two-column (7/5 split)
- Workflow: 4/7 column split with funnel chart
- Capabilities: 4/7 split with 2-col card grid
- System Views: 5/6 split with routing canvas
- Teams: 4/7 split with dashboard preview
- FAQ: 4/7 split with accordion
- Footer: three-column link grid

## Elevation & Depth

The system is flat and uses tonal layering rather than shadows for depth. Hairline rules (1px, rgba(245,245,245,.16)) make transitions legible without cards.

- **No box shadows** on content surfaces — depth comes from background color shifts between sections
- **Signal cards**: thin border (1px white/15) with hover lift (4px upward) and brighter border
- **Topbar**: backdrop-blur with semi-transparent background on scroll
- **Buttons**: 2px hover lift with scale(.97) press feedback

## Shapes

The system avoids large uniform corner radii. Forms are sharp and editorial.

- **Buttons**: no border-radius (sharp corners)
- **Cards**: no border-radius (sharp corners)
- **Status dots**: full circle (rounded-full) — the only rounded elements
- **Orbital rings**: full circle borders for decorative CTA accents
- **Signal cards**: thin borders, no radius, hover lift

## Components

### Signal Button
Primary action. Soft blue (#94A9BF) background, ink (#0A0A0A) text, sharp corners. 2px upward hover lift, scale(.97) press. Arrow icon that nudges on hover.

### Ghost Button
Secondary action. Transparent background, thin white/22 border. Cyan border on hover, subtle background tint. Arrow icon.

### Status Dot
Live-state indicator. Small blue circle with a pulsing ping halo (2s animation). Used in topbar, hero, dashboard, and footer.

### Signal Card
Thin-bordered surface for capabilities, events, and telemetry. 1px white/15 border, ink-raised background. Hover: brighter border + 4px upward lift.

### Section Eyebrow
IBM Plex Mono, uppercase, 0.68rem, 0.14em tracking. Color varies by section context (purple, blue, cyan).

### Section Heading
DM Serif Display, clamp-based sizing, tight leading. Often split across lines with a muted secondary color for the second line.

### Reveal on Scroll
[data-reveal] elements start at opacity:0 + translateY(20px) and animate to visible with revealUp (720ms ease-out). Staggered via animationDelay. Reduced-motion users see all elements immediately.

### Toast
Fixed bottom-center, role="status", dark background with blue border. Auto-clears after 3.4s. Used for prototype CTA feedback.

## Do's and Don'ts

### Do
- Use the ink canvas with editorial type for all marketing surfaces
- Keep purple as atmospheric undertone, not primary action
- Use soft blue (#94A9BF) for all primary actions and live states
- Use IBM Plex Mono for all labels, metrics, and system text
- Use hairline rules (1px white/16) for section transitions
- Use the Silk field as the approved atmospheric background
- Use reveal-on-scroll for section entrance with proper stagger
- Keep CTAs as operational verbs: "Run a live campaign", "Start a free campaign"
- Keep all body and table content in off-white (#F5F5F5) or muted off-white (#929a91 / #A3ABA0)
- Keep font sizes ≥ 0.75rem (12px) for any visible label, ≥ 0.875rem (14px) for body copy

### Don't
- Do not use green as a primary interface accent
- Do not add decorative neon, glass effects, or gradient text
- Do not center all content — use the asymmetric rail-and-canvas structure
- Do not fabricate testimonials, ratings, or customer proof
- Do not claim placeholder integrations are live
- Do not use large border-radius on cards or buttons
- Do not animate from scale zero
- Do not use the system display face (Arial Black, Impact) as the display voice

### Color Use Policy — strict
- **Soft blue (#94A9BF) is for action, telemetry, and live-state only.** Acceptable uses: primary buttons, live indicators, progress bars, active status dots, signal headers, the LivePill, the pulse ring on active campaigns, tooltip stroke, charts/lines, hover-arrow color, View All hover state.
- **Blue is never used for body copy, table values, status text, or any content the user reads as information.** Metric numbers in tables, status words ("Active" / "Inactive"), and any inline content must use off-white (#F5F5F5) or muted off-white (#929a91 / #A3ABA0).
- **Atmospheric purple (#8967A4) is for atmosphere and rare emphasis only** — Silk field, the `where to?` headline accent, ambient blobs, dot accents, the coming-soon icon tile, **and text meant to be highlighted (eyebrows, lead CTAs, "where to?" lead)**. Permitted on text.

### Decoration Bans — strict
- No radial-gradient cursor spotlights on hover (anti-pattern, decorative).
- No bright glows or zero-offset halos. If depth is needed, use tonal layering or 1px hairlines.
- No glass / backdrop-blur as decoration. Backdrop-blur is reserved for topbar overlays.
- No gradient text. Emphasis comes from weight or size.
- No geometric masks (clip-path polygons, radial cutouts) used as decoration.
- No emoji or unicode glyphs in place of a real icon.
- No drop-shadows. Depth comes from tonal layering, not shadow blur.
- No animations that cause eye-strain: `animate-pulse` on a static label, glittery sweep, or rapid blink.

## Color roles — definitive (2026-09)

| Token | Hex | Role |
|-------|-----|------|
| `ink` | `#0A0A0A` | Page background. The dominant canvas. |
| `ink-raised` | `#111313` | Card / panel surface. Sits on top of the ink canvas. |
| `clean-white` | `#F5F5F5` | Primary body text. |
| `signal-purple` | `#8967A4` | **Main UI accent. Permitted on text meant to be highlighted** (eyebrows, "where to?" lead, primary button labels, lead CTAs in cards). Also: brand mark, ambient blobs, the "where to?" headline accent, the coming-soon icon tile. |
| `signal-blue` | `#94A9BF` | **Secondary signal. Icons only.** Never on text. Used for: live status dots, pulse rings, chart strokes, gradient image accents, side icons, hover-arrow color, View All hover state, button-icon-adjacent, **never text.** |
| `signal-cyan` | `#8EA3BC` | Secondary telemetry — same constraints as `signal-blue` (icons/visual only). |
| `signal-deep` | `#251333` | Deep purple backdrop, for atmospheric layers. |
| `mineral` | `#98A59D` | Reserved for very-rare secondary copy. |
| `sage` | `#596157` | Metadata, tertiary copy, inactive state. **Permitted on text** as muted body. |
| `rule` | `rgba(245,245,245,.16)` | Hairline dividers (1px). |

### Forbidden for body text
- **Blue, cyan, or any signal color on body text** (parity with the PRODUCT.md policy).
- **Green** as a primary interface accent.
- **Gradient text** / `background-clip: text`.

## Typography — definitive (2026-09)

| Role | Family | Use |
|------|--------|-----|
| **Display** (page titles, hero text, card titles) | **DM Serif Display** | Headlines. The primary voice. |
| **Body** (paragraphs, labels, buttons, table cells) | **Manrope** | Body and UI. Secondary. |
| **Eyebrow / mono** (section labels, metric values, IDs) | **IBM Plex Mono** | Eyebrows and small numerical text. Secondary. |

Manrope and IBM Plex Mono **support** display serif. They do not replace it. Any element that reads as a heading — page title, card title, hero, section heading — uses display serif.

### Font size minimums (strict)
- Visible labels ≥ 0.75rem (12px = `text-xs`).
- Body copy ≥ 0.875rem (14px = `text-sm`).
- Anything smaller is a violation.

## Where-to page parallax (one authored moment)

- **Foreground = one layer**: the hero text + the entire card row move together.
- **Background = static** (or animates via lightweight CSS only).
- The foreground's transform is bound to the mouse via `useMotionValue` + `useSpring` (smoothed).
- The two layers must be visibly distinct: when the cursor moves, the foreground shifts but the background doesn't, producing a depth effect.

The background may include a lightweight, GPU-only CSS animation (e.g. slow drift, subtle gradient rotation) but **no library cost** — only `@keyframes` and `transform` / `opacity`.

## Sidebar × body alignment standard

- **Sidebar width is fixed per breakpoint**: 300px desktop, full-width drawer on mobile.
- The sidebar is `sticky top-0 self-start h-screen` so it stays anchored during scroll.
- **Body content left edge** is `sidebar.width + mainPaddingLeft`. The main padding is `p-4 md:p-8` (16/32px) on every dashboard page.
- The same horizontal gutter applies across overview, billing, leads, KB, settings, analytics, integrations, call logs, admin, campaigns, where-to. No page should start with extra indentation, or float a card off the right.

## Component patterns — strict (refactored 2026-09)

### Sidebar
- 300px desktop, `sticky top-0 self-start h-screen`, `bg-[#0a0a0a] border-r border-white/10`.
- Header: LINKLY logo (size 54) + "LINKLY" (text-[2rem] extrabold uppercase) at left, `h-[7rem]`, `border-b border-white/10`.
- Nav: collapsible groups (Agents, Contact, Analytics, Connect, Billing) with chevron.
- Active item: `bg-[#8967a4]/10 text-[#f5f5f5] border-l-2 border-[#8967a4] -ml-px`.
- Footer: Settings + Log Out, `border-t border-white/10`.

### Buttons
- Primary: `bg-[#8967a4] text-[#f5f5f5] hover:bg-[#9a78b5] transition-colors`, no rounded.
- Secondary: `border border-white/10 text-[#f5f5f5] hover:bg-white/5`, no rounded.
- Ghost: `text-[#f5f5f5] hover:bg-white/5`, no rounded.
- Active state on press: `scale(0.97)`.

### Cards
- `bg-[#111313] border border-white/10 p-5`, no rounded.
- Hover: `border-white/20` (no shadow, no lift).

### Tables
- Header: `font-mono text-xs uppercase tracking-[.14em] text-[#929a91]`.
- Cells: `text-sm text-[#f5f5f5]`, numeric cells `font-mono tabular-nums`.
- Row dividers: `border-b border-white/5`.

### Status pills / indicators
- Active: `border-[#f5f5f5]/30 text-[#f5f5f5]` (off-white, not blue).
- Inactive / muted: `text-[#929a91]` or `text-[#596157]`.
- Live dot: `bg-[#f5f5f5]` for active, `bg-[#8967a4]` for coming-soon.
- Pulse rings on live indicators: `bg-[#94a9bf]` (blue) — that's the **only** acceptable use of blue on visual signal.
