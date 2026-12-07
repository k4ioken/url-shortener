# Linkly — Infrastructure Design System

## Positioning

Linkly is the infrastructure for teams that need fast and reliable endpoints. The system combines editorial warmth with operational precision: human language up front, machine-readable signals underneath.

## Visual language

The visual language is a near-black ink canvas with clean off-white editorial type and a disciplined blue/purple signal system. Purple appears as a soft atmospheric undertone rather than a primary action color. Layouts use an asymmetric rail-and-canvas structure rather than a centered SaaS template. Thin rules, event-log labels, live dots, sparse orbital traces, and a real-time React Three Fiber Silk field make the system feel active without resorting to decorative neon. The Silk field is the approved atmospheric layer; signal canvasses are a separate product-visualization layer.

## Color tokens

| Token | Value | Role |
| --- | --- | --- |
| Ink | `#0A0A0A` | Primary canvas and footer |
| Ink raised | `#111313` | Panels, diagrams, dashboard surfaces |
| Clean white | `#F5F5F5` | Primary editorial copy and light section background |
| Soft blue | `#94A9BF` | Primary action, live state, progress |
| Muted blue | `#7182A1` | Secondary graph emphasis and KPI differentiation |
| Soft cyan | `#8EA3BC` | Secondary telemetry, links, response metrics |
| Atmospheric purple | `#8967A4` | React Bits Silk field, funnel stages, and rare emphasis |
| Mineral | `#98A59D` | Secondary copy on dark surfaces |
| Sage | `#596157` | Metadata, tertiary copy, inactive state |
| Rule | `rgba(245,245,245,.16)` | Hairline separators and panel borders |

Soft blue and purple are reserved for meaningful system states and measured visual emphasis. Purple can carry the atmospheric layer and selected funnel stages; blue carries action, telemetry, and graph movement. Avoid green as a primary interface accent in this system.

## Typography

| Role | Typeface | Guidance |
| --- | --- | --- |
| Display | Instrument Serif | 4.5–8.8rem hero; 3–5.8rem section leads; light negative tracking (-0.015em); use italics for a human counterpoint |
| Body/UI | Geist | 14–18px body copy; 600 for actions; line-height 1.6; tabular numerals in tables and metrics |
| Utility | Geist Mono | 11–12px all-caps labels, live status, IDs, metrics, code examples |

## Layout

The page is organized around a persistent conceptual signal rail. Desktop sections use a 12-column grid, but the main content intentionally shifts between left-anchored copy and right-anchored canvases. Content should have a visible edge, offset, or hanging label; avoid repeated full-width centered blocks.

Spacing follows a 4px base unit with section padding generally between 7rem and 10rem on desktop, 5.5rem and 7rem on mobile. Hairline rules make transitions legible without excessive cards.

## Component principles

### Signal button

Use for the primary next action. Soft blue background, compact arrow, `scale(.97)` on press, and a two-pixel upward hover lift. Primary copy should be an operational verb: “Run a live campaign,” “Start a free campaign,” or “Read the docs.”

### Ghost button

Use for secondary actions and exploration. Transparent background, thin rule, and cyan border on hover. Pair with directional icons, not decorative icons.

### System label

Use IBM Plex Mono in uppercase with expanded tracking. Examples include `LIVE / CAMPAIGN_04`, `HANDOFF READY`, `CONSENT / VERIFIED`, and `AUTO-REFRESH / 03s`.

### Signal card

Use thin bordered surfaces for meaningful units such as a capability, event log, or telemetry panel. Cards should reveal a slightly brighter border and a 4px upward lift on hover. Avoid large uniform corner radii.

### Abstract signal canvas

Use a number-first chart surface to show system performance, not a literal audio chart. Each canvas should have one clear metric story, a compact set of labeled values, proportional bars or a measured trend line, and a restrained amount of motion. Use purple and blue as the visualization language; keep strokes thin, halos low-contrast, and numbers legible. The canvas should communicate conversion, routing, and progress without becoming decorative noise.

The approved React Bits Silk background sits behind content and remains unchanged when signal canvasses are refined. Do not layer a second hero wave image over the Silk field. Product canvasses use opaque or semi-opaque surfaces so text remains legible over the atmospheric background. Bklit-inspired chart surfaces may use proportional funnel bars, KPI cards, grid lines, percentages, and short trend lines to make the system's obsession with numbers visible.

### Patterned pie chart

Use the official Bklit `PieChart` and `PieSlice` primitives when the story is outcome mix rather than stage progression. The hero uses the supplied composition with four `PatternLines` definitions: diagonal, horizontal, vertical, and diagonal-right-to-left. Keep fills monochrome with `#F5F5F5` and controlled opacity so the pattern is legible on `#0D1113` without introducing color into the chart. Native Bklit arc animation and hover offset provide the interaction; the surrounding labels and KPI footer provide the context.

## Motion system

Motion is explanatory and interruptible. Use CSS transitions for hover and state changes, and keep frequent UI interactions below 220ms. Use 550–750ms ease-out reveals for sections with 30–100ms stagger between sibling items. Never animate from scale zero. Chart segments and graph traces enter in 90ms staggered steps. Hero signals loop slowly between 6–8 seconds. The React Bits Silk field uses `speed={5}`, `scale={1}`, `color="#8967A4"`, `noiseIntensity={1.5}`, and `rotation={0}` in the hero; a slower, lower-opacity instance supports the team section. Keep the Silk canvas behind content with `pointer-events: none` and preserve it as the approved background treatment. Abstract signal canvasses use slow dashed-trace drift and low-opacity orbital motion, with purple and blue carrying the visualization signal. Use only GPU-friendly motion and keep both layers visually subordinate to the headline.

| Motion | Duration | Easing | Purpose |
| --- | --- | --- | --- |
| Button press | 160ms | `cubic-bezier(.23,1,.32,1)` | Confirm input |
| Hover lift | 180–220ms | Same | Create tactile response |
| Section reveal | 720ms | Same | Establish hierarchy on scroll |
| Signal trace | 9–15s | ease-in-out / linear | Show a route is active |
| Orbital ring | 12–16s | linear | Suggest live system depth |
| Silk field | Continuous | React Three Fiber shader loop | Add tactile, atmospheric depth without competing with the canvas |
| FAQ expansion | 300ms | ease-out | Reveal supporting detail |
| Toast | 180ms in / 200ms out | ease-out | Confirm prototype interaction |

All non-essential motion is disabled or reduced under `prefers-reduced-motion: reduce`.

## Interaction rules

Tabs should change between a human-readable call and the underlying API payload. FAQ items should open inline and preserve the page’s rhythm. CTAs that do not have a real backend should clearly confirm prototype state rather than pretending a submission succeeded.

## Accessibility

Keep text contrast high on all surfaces, provide visible focus rings through the global tokens, use semantic headings, label icon-only navigation controls, include `aria-live` for tab content, and respect reduced motion. The waveform graphic is decorative/illustrative and is paired with textual state labels.

## Content rules

Headlines are direct and slightly editorial. CTA copy is a verb and an outcome. Microcopy is factual, calm, and specific. Do not claim that a placeholder integration is live. Do not fabricate testimonials, ratings, or customer proof.

## Color Discipline Policy — strict (updated)

- **Soft blue (#94A9BF) is action and signal only.** Permitted for primary buttons, live indicators, progress bars, active status dots, signal headers, the LivePill, the pulse ring on active campaigns, tooltip strokes, chart lines, hover-arrow color, and View All hover state. It is **never** used for body copy, table values, status text, metric numbers, or any inline content the user reads as information.
- **Body and table content** uses off-white (#F5F5F5) for primary text and muted off-white (#929a91 / #A3ABA0 / #596157) for secondary text.
- **Atmospheric purple (#8967A4)** is for atmosphere and rare emphasis only — Silk field, the "where to?" headline accent, ambient blobs, dot accents, the coming-soon icon tile. Never for body text.
- **Green is forbidden** as a primary interface accent.
- **Font size minimums**: every visible label ≥ 0.75rem (12px), every body copy ≥ 0.875rem (14px).

## Decoration Bans — strict (updated)

- No radial-gradient cursor spotlights on hover.
- No bright glows or zero-offset halos.
- No glass / backdrop-blur as decoration. Backdrop-blur is reserved for topbar overlays.
- No gradient text. Emphasis comes from weight or size.
- No geometric masks used as decoration.
- No emoji or unicode glyphs in place of a real icon.
