# Azure Sky theme, light/dark mode, and Intel briefs grouping switch

Date: 2026-12-03 · Status: draft for the owner's approval (calls marked "builder's call" were made by Claude and can be overridden)

## Intent

Sarvachakshu is an OSINT monitoring site for India: news, markets and security reporting. The owner wants it to feel like a serious command centre that is receiving data, with the tone of journalism, stock markets and defence. Three changes:

1. **Intel briefs** gets a switch to group the briefing by **Sectors** or by **Alert level**. Under the switch, a sub-heading offers the options for the chosen grouping, starting with **Show all**.
2. **Light and dark mode** across the whole site, with a new **Azure Sky** theme.
3. **Motion and background**: anime.js animations on Intel briefs, and the React Bits **Radar** background.

## Goals

- The switch is the main way to read the briefing: by alert level (High first) or by sector.
- One Azure Sky look in both modes, and a toggle to change between them.
- Motion feels purposeful, not decorative. Only the two approved animations.
- A High alert remains the most visible thing on any screen.

## Non-goals

- No other anime.js animations. The live-data pulse, filter shuffle, high-alert sweep and theme reveal were proposed and not chosen.
- No change to data, the API, tagging or the sign-in system.
- The sign-in gate page (`public/gate.html`, a standalone page with its own styles) is not themed in this change. *Builder's call: it is outside the React app; theming it is a separate small job.*

## Anti-goals (a failure even if it works)

- Reusing the look of the owner's other sites. **signal-atlas** uses muted slate navy with blue and amber; **mvjce-championship-hub** uses forest green, lime and cream. Azure Sky must be clean, saturated blue on white, and deep ocean blue in dark mode. Never grey-slate.
- Black, graphite or grey surfaces. The owner asked for a **blue-only** palette.
- Pink, indigo or violet-leaning blues. These were rejected.
- Text made hard to read by the background, or alerts that are hard to tell apart.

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
| header | gradient `#0a6fb5 → #0b84d8`, white text | gradient `#082036 → #0b2a48`, `#e3f2fd` text |
| High | `#d92d2a` | `#ff5f57` |
| Elevated | `#c4780a` | `#f5ad3d` |
| Routine | `#7f9db5` | `#5f86a8` |
| gain | `#13834a` | `#3fd18a` |
| loss | `#d92d2a` | `#ff5f57` |

**Shape and depth:**
- **Corners:** cards and panels 12px, the switch 12px, and pill-shaped option chips. *The owner asked for rounded edges.*
- **Shadows:** soft and layered, tinted blue in light mode and deep in dark mode. *The owner asked for shadows.*
  - light small `0 1px 2px rgba(10,111,181,.08), 0 1px 3px rgba(10,111,181,.08)`
  - light medium `0 2px 4px rgba(10,111,181,.06), 0 8px 18px -6px rgba(10,111,181,.18)`
  - dark small `0 1px 2px rgba(0,0,0,.45)`
  - dark medium `0 2px 4px rgba(0,0,0,.35), 0 10px 24px -8px rgba(0,0,0,.65)`
  - the active switch pill gets an accent glow: `0 3px 10px -2px` in the accent colour at 50%

**Type** (from theme M, kept by the owner): **Playfair Display** for headings, **Libre Franklin** for body and UI, and **Roboto Mono** for data, labels and numbers.

### Intel briefs switch

- **Switch:** a segmented control labelled **Sectors | Alert level**. It defaults to **Alert level**, which matches today's High > Elevated > Routine order.
- **Sub-heading** under it: "Choose alert level" or "Choose sector". It is followed by pill options: **Show all**, then High / Elevated / Routine, or the sectors.
  - Sector options come from the sectors present in that day's reports, in the `topics` order from `src/data.js`. *Builder's call: this avoids options that would show nothing.*
- **Show all:**
  - in Alert level mode, the briefing is grouped High → Elevated → Routine, with items newest first. This is today's behaviour.
  - in Sectors mode, it is grouped by sector, with items ordered by alert level (highest first), then newest first.
- **Choosing an option** shows only that group.
- Switching grouping resets the option to **Show all**. *Builder's call.*
- The item tag shows the other dimension. Grouped by alert level, the tag shows the **sector**; grouped by sector, it shows the **alert level** with its colour.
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

The approved mockup is `combined-motion-radar.html`. It is described here because the brainstorming files are not in the repo.

### Background: React Bits Radar, approved by the owner

- **Placement:** a fixed layer behind the whole site, under all content. Panels and cards stay opaque, so the radar only shows in the gaps and never reduces text contrast.
- **Settings** *(builder's call, tune by eye)*:
  - `mode="sweep"`, `color` set to the accent colour (`#0b84d8` light / `#38b6ff` dark)
  - `lightMode` on in light mode
  - low `opacity` around 0.35–0.5, `targets` around 4, low `clutter`, `grain` 0, some `fade`
  - centred off to the right (`centerX` around 0.75, `centerY` around 0.3), so the sweep isn't directly behind the main column
  - `mouseInteraction` on
- **Install:** the component comes from React Bits as copy-paste source, through the shadcn/jsrepo installer or by copying from reactbits.dev, so it lives in the repo. Any library it depends on is installed. Use the JS + CSS variant, because the project is JavaScript, not TypeScript.

### Reduced motion and performance

- With `prefers-reduced-motion: reduce`, there are no anime.js animations and content appears instantly. The radar is `paused`, so it still shows as a static scope.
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
