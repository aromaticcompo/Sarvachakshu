# Azure Sky theme, light/dark mode, and Intel briefs grouping switch

Date: 2026-12-03 · Status: draft for the owner's approval (calls marked "builder's call" were made by Claude and can be overridden)

## Intent

Sarvachakshu is an OSINT monitoring site for India: news, markets and security reporting. The owner wants it to feel like a serious command centre that is receiving data, with the tone of journalism, stock markets and defence. Three changes:

1. **Intel briefs** gets a switch to group the briefing by **Sectors** or by **Alert level**. Under the switch, a sub-heading offers the options for the chosen grouping, starting with **Show all**.
2. **Light and dark mode** across the whole site, with a new **Azure Sky** theme.
3. **Motion and background**: anime.js animations on Intel briefs, and the React Bits **Radar** background, on the site and on the **sign-in page**, which also gets a **live data pulse**.
4. **A humane design**, which the owner asked for explicitly: it must not look like generic AI or template output. See "Anti-template rules" below; they override any visual detail elsewhere in this doc.

## Goals

- The switch is the main way to read the briefing: by alert level (High first) or by sector.
- One Azure Sky look in both modes, and a toggle to change between them.
- Motion feels purposeful, not decorative. Only the two approved animations.
- A High alert remains the most visible thing on any screen.

## Non-goals

- No other anime.js animations. The live-data pulse, filter shuffle, high-alert sweep and theme reveal were proposed and not chosen.
- No change to data, the API, tagging, or how sign-in works (codes, owner password, sessions). The sign-in page changes only in how it looks.

## Anti-goals (a failure even if it works)

- Reusing the look of the owner's other sites. **signal-atlas** uses muted slate navy with blue and amber; **mvjce-championship-hub** uses forest green, lime and cream. Azure Sky must be clean, saturated blue on white, and deep ocean blue in dark mode. Never grey-slate.
- Black, graphite or grey surfaces. The owner asked for a **blue-only** palette.
- Pink, indigo or violet-leaning blues. These were rejected.
- Text made hard to read by the background, or alerts that are hard to tell apart.
- Anything that reads as AI or template output (see "Anti-template rules").

## Anti-template rules (owner: "humanize the design so it doesn't look like AI slop")

The approved look is the mockup `humanized-v1.html`. It should read like a real news desk or wire service, not a generated dashboard. These rules override any visual detail elsewhere in this doc.

**Banned:**
- **One rounded card per item with a coloured stripe down its left edge.** This is the clearest AI-template pattern. Remove it everywhere it exists today, including the briefing, report rows and the priority queue.
- **Glows:** no glow under the active switch or buttons, and no neon `box-shadow` in any accent colour.
- **Gradients:** none on the header, buttons or headings, and no gradient text. The header is a solid blue.
- **Labels:** no uppercase, wide-letter-spaced monospace labels on everything. Monospace is only for times, numbers, codes and figures.
- **Pills on static text:** no rounded pills around static counts, timestamps, sources or tags. Pills (or underlined options) are only for things you can click.
- **Emoji as icons:** for example ☀ ☾. Use lucide icons (`Sun`, `Moon`, `Eye`).
- **Blur and decoration:** no frosted-glass blur panels, decorative blobs, or floating shapes.
- **Depth:** no stacked depth effects on one element. Each element uses one of border, shadow or fill, not all three.

**Required:**
- **Briefing layout:** each briefing is **one panel**, and items are **rows divided by hairlines**. The time sits in its own narrow monospace column on the left, then the headline (semibold). Under the headline is one quiet line: `Sector · City`, or `■ Level · City` when grouped by sector, where ■ is a small square in the level colour followed by the level word.
- **Group headings:** a heading is the group name in its colour, then the count as plain muted text, with a thin rule underneath.
- **Sub-options:** shown as a row of text options with a 2px underline on the selected one, labelled "Show:" or "Sector:". This replaces the row of bubbles in the earlier mockup.
- **Switch:** the Sectors / Alert level segmented control keeps its sliding fill, with a solid accent and no glow.
- **Corners:** panels 10px, controls 6–8px. Not every element is rounded.
- **Shadows:** one faint level, on panels only. Light: `0 1px 2px rgba(10,80,140,.06), 0 4px 12px rgba(10,80,140,.06)`. Dark: `0 1px 2px rgba(0,0,0,.35), 0 6px 16px rgba(0,0,0,.25)`. *The owner asked for shadows; this keeps them, but quiet.*
- **Copy:** plain and specific. For example "Open-source briefing · 30 Nov 12:00 – 1 Dec 12:00 IST", "Enter access code", "Receiving". No marketing lines.
- **Market figures:** signed percentages (`+0.42%`, `−0.11%`) with tabular numbers, not ▲▼ in coloured pills.

## Decisions made with the owner

### Colour theme: Azure Sky, blue only, warning colours kept

All interface colours are blue: surfaces, header, borders, buttons, text tints and shadows. The only non-blue colours are the **alert levels** and **market gains and losses**, so they stand out.

| Token | Light | Dark |
|---|---|---|
| page background | `#f2f8fd` | `#06182a` |
| text | `#0b2236` | `#e3f2fd` |
| titles | `#06507f` | `#ffffff` |
| card / panel | `#ffffff` | `#0b2540` |
| border / line | `#d3e7f6` | `#173a5c` |
| muted text | `#557189` | `#93b6d3` |
| accent (buttons, active) | `#0b84d8` | `#38b6ff` |
| accent text | `#0a6fb5` | `#7fd0ff` |
| text on accent | `#ffffff` | `#06182a` |
| selected tint | `#e6f4fd` | `rgba(56,182,255,.14)` |
| header (solid) | `#0a6fb5`, white text, nav `#cfe6f8` | `#08213a`, text `#e3f2fd`, nav `#93b6d3` |
| group rule / control border | `#b9d4ea` | `#24527c` |
| High | `#d92d2a` | `#ff5f57` |
| Elevated | `#c4780a` | `#f5ad3d` |
| Routine | `#7f9db5` | `#5f86a8` |
| gain | `#13834a` | `#3fd18a` |
| loss | `#d92d2a` | `#ff5f57` |

**Shape and depth:** the owner asked for rounded edges and shadows. These are kept, at the restrained values in "Anti-template rules": panels 10px, controls 6–8px, one faint panel shadow, and no glow.

**Type** (from theme M, kept by the owner): **Playfair Display** for headings, **Libre Franklin** for body and UI, and **Roboto Mono** for data, labels and numbers.

### Intel briefs switch

- **Switch:** a segmented control labelled **Sectors | Alert level**. It defaults to **Alert level**, which matches today's High > Elevated > Routine order.
- **Sub-options** beside or under it, labelled "Show:" or "Sector:": **Show all**, then High / Elevated / Routine, or the sectors. They are text options with an underline on the selected one, as in "Anti-template rules".
  - Sector options come from the sectors present in that day's reports, in the `topics` order from `src/data.js`. *Builder's call: this avoids options that would show nothing.*
- **Show all:**
  - in Alert level mode, the briefing is grouped High → Elevated → Routine, with items newest first. This is today's behaviour.
  - in Sectors mode, it is grouped by sector, with items ordered by alert level (highest first), then newest first.
- **Choosing an option** shows only that group.
- Switching grouping resets the option to **Show all**. *Builder's call.*
- Each row's quiet line shows the other dimension. Grouped by alert level, it shows `Sector · City`; grouped by sector, it shows `■ Level · City` in the level colour.
- The choice is kept in the URL hash, in the same way the explore page keeps its filters. A briefing link then opens in the same view, and the gate fix (reload after sign-in) keeps it. *Builder's call.*
- Print layout keeps working and prints the current view.

### Light and dark mode

- **Toggle:** a sun/moon icon button in the header, next to the bookmark icon. It has an accessible label ("Switch to dark mode" / "Switch to light mode").
- **Remembering the choice:** it is saved in `localStorage`. On a first visit the site follows the device's `prefers-color-scheme`. *Builder's call.*
- **Applied to the root:** `data-theme="light|dark"` on `<html>`. It is set before first paint by a tiny inline script in `index.html`, so there is no flash of the wrong theme. `meta theme-color` is updated to match.
- **Covers every page:** overview, map, Intel briefs, markets, sources, watchlist, analyst, access, modals, footer and the event-details dialog.
- **Map:** the canvas outline in `src/IndiaMap.jsx` currently hard-codes its fill and stroke colours. These must come from the theme tokens and redraw when the theme changes.
- **Access-code QR image:** it stays dark on white in both modes so it scans reliably. *Builder's call.*

### Motion (anime.js), approved by the owner: "Briefing cascade" + "Sliding switch" combined

Only on Intel briefs:
1. **Page load:** briefing group headings and cards rise and fade in, top to bottom: `translateY 16→0`, `opacity 0→1`, `stagger(55ms)`, 520ms, `outCubic`.
2. **Changing Sectors / Alert level:** the blue pill slides to the chosen segment (`translateX` and `width`, 520ms, `outBack(1.6)`). The options fan in (`translateX -10→0`, `opacity`, `stagger(40ms)`, 380ms). The regrouped briefing cascades in as in step 1.
3. **Choosing an option:** the filtered briefing cascades in as in step 1.

The motion was approved in the mockup `combined-motion-radar.html`, and the final look in `humanized-v1.html`. Both are described here because the brainstorming files are not in the repo.

### Background: React Bits Radar, approved by the owner

- **Placement:** a fixed layer behind the whole site, under all content. Panels and cards stay opaque, so the radar only shows in the gaps and never reduces text contrast.
- **Settings** *(builder's call, tune by eye)*:
  - `mode="sweep"`, `color` set to the accent colour (`#0b84d8` light / `#38b6ff` dark)
  - `lightMode` on in light mode
  - low `opacity` around 0.35–0.5, `targets` around 4, low `clutter`, `grain` 0, some `fade`
  - centred off to the right (`centerX` around 0.75, `centerY` around 0.3), so the sweep isn't directly behind the main column
  - `mouseInteraction` on
- **Install:** the component comes from React Bits as copy-paste source, through the shadcn/jsrepo installer or by copying from reactbits.dev, so it lives in the repo. Any library it depends on is installed. Use the JS + CSS variant, because the project is JavaScript, not TypeScript.

### Sign-in page: Radar background + live data pulse (owner's request)

- **Look:** the sign-in page (`public/gate.html` today) gets the Azure Sky theme, light or dark from the same stored choice or device setting, and the **React Bits Radar** behind a centred, opaque sign-in panel. The radar is centred (`centerX/centerY` 0.5). The panel has no blur, 10px corners and one faint shadow.
- **Live data pulse:** at the bottom of the panel, a dot with a ring that pulses outward continuously (anime.js: `scale 1→3`, `opacity .7→0`, 2s, two rings offset by 1s, looping). Next to it are the word "Receiving" and a live IST clock (`HH:MM:SS IST`) that updates every second.
- **No data before sign-in:** the pulse and clock are decorative. **Nothing is fetched before sign-in**, so no feed counts, headlines or market figures appear on this page.
- **Behaviour unchanged:** six-digit entry, paste, owner sign-in switch, error messages, rate-limit message, and the reload-after-sign-in fix.
- **Build constraint (important):** `middleware.js` lets only `gate.html`, `gate.css`, `api/auth`, `api/ingest` and `favicon.ico` through without a session. Everything under `/assets/` needs a session cookie. A React-based sign-in page therefore can't load the main app's bundle.
  - **Chosen:** build the sign-in page as its **own small Vite entry**, with a separate build into its own folder (for example `dist/gate/`, served at `/gate/`). Add that path to the middleware's exceptions, and make the middleware rewrite to the new sign-in page.
  - The sign-in bundle must contain only the sign-in page, the Radar and anime.js: no app code and no data. Check this after building by listing what the folder contains.
  - **Rejected alternative:** hand-drawing a radar in plain JS inside `gate.html` keeps the page tiny, but it isn't the React Bits component the owner chose.

### Reduced motion and performance

- With `prefers-reduced-motion: reduce`, there are no anime.js animations and content appears instantly. The radar is `paused`, so it still shows as a static scope. On the sign-in page the pulse ring doesn't animate, and the clock still ticks.
- The radar pauses while the tab is hidden, if the component doesn't already do so.
- On small screens (under 640px), the radar is lighter: lower `dpr` and fewer targets. *Builder's call.*

## Approaches considered for building the theme

1. **Turn every colour into a theme setting (chosen).** Replace the hard-coded hex values in `src/styles.css` with CSS custom properties. Light values sit on `:root` / `[data-theme=light]` and dark values on `[data-theme=dark]`. The stylesheet has about 218 hex values in three stacked layers from past redesigns, many with `!important`. While converting, collapse those layers into one, so each element has one rule. This is more work up front, but it is the only way both modes stay correct as the site changes.
2. **Add a new override layer on top.** Append theme rules that override the existing three layers. This is quicker, but it needs `!important` everywhere and breaks whenever an older rule wins, which is how the existing layering already behaves. Rejected.
3. **Move styling into Tailwind classes.** Tailwind is already imported, but the site barely uses it. Rewriting the markup is out of scope for a theme change. Rejected.

The owner was told the reasoning and approved approach 1.

## Constraints

- The stack is Vite 6, React 19, plain JavaScript, Tailwind 4 (imported) and lucide-react icons. It deploys on Vercel and the site is behind a sign-in gate.
- Add `animejs` (v4: `import { animate, stagger } from 'animejs'`) and whatever the Radar component needs.
- Keep the existing features working: map, filters, watchlist, markets, access codes, print briefing, idle timeout, keyboard focus outlines, skip link.
- Contrast: body text and controls must meet WCAG AA in both modes.

## Left to the builder

- Exact Radar tuning within the ranges above, judged in both modes.
- How to structure the stylesheet clean-up, as long as each element ends up with one source of colour.
- Whether to put the briefing switch state in the hash (recommended) or in component state.
- The focus outline colour, which must stay clearly visible on the blue: the accent in dark mode and `#06507f` in light mode, or similar.
