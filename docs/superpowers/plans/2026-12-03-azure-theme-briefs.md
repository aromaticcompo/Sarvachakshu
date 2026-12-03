# Azure Sky theme, light/dark mode, Intel briefs switch: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle Sarvachakshu in the blue-only Azure Sky theme with a light/dark toggle, add a Sectors / Alert level switch to Intel briefs, add two anime.js animations, and put the React Bits Radar behind the site and the sign-in page, which also gets a live pulse.

**Architecture:**
- **Theme:** every colour becomes a CSS custom property on `:root[data-theme]`. A small `theme.js` module resolves, stores and applies the mode.
- **Briefing:** grouping and filtering is a pure module (`briefing.js`, unit-tested), and `Briefings` renders its result as wire-style rows.
- **Motion and radar:** anime.js calls live in one `motion.js` module that respects reduced motion. The Radar is wrapped once (`ThemedRadar`) and used by both the app and the sign-in page.
- **Sign-in page:** it becomes its own small Vite build under `/gate/`, which the middleware lets through.

**Tech Stack:** Vite 6, React 19 (JS), Tailwind 4 import, lucide-react, `animejs@4`, React Bits Radar (JS + CSS), `@fontsource` fonts, Vitest + jsdom for unit tests.

**Spec:** `docs/superpowers/specs/2026-12-03-azure-theme-briefs-design.md`. Read it first; the "Anti-template rules" section overrides visual details anywhere else.

## Global Constraints

- **Colours:** the token values in the spec's colour table, verbatim. No black, graphite or grey surfaces, and no pink, indigo or violet blues.
- **Alert and market colours:** the only non-blue colours. High `#d92d2a` / `#ff5f57`, Elevated `#c4780a` / `#f5ad3d`, Routine `#7f9db5` / `#5f86a8`, gain `#13834a` / `#3fd18a`, loss `#d92d2a` / `#ff5f57` (light / dark).
- **Fonts:** Playfair Display (headings), Libre Franklin (body/UI), Roboto Mono (times, numbers, codes only). Self-hosted with `@fontsource/*`, with no request to Google.
- **Anti-template rules (spec), all banned:** left-stripe cards, glows, gradients on header/buttons/headings, uppercase spaced mono labels, pills on static text, emoji icons, blur. Each element uses only one of border, shadow or fill.
- **Shape:** panels 10px radius, controls 6–8px. One shadow level, on panels only.
  - Light: `0 1px 2px rgba(10,80,140,.06), 0 4px 12px rgba(10,80,140,.06)`
  - Dark: `0 1px 2px rgba(0,0,0,.35), 0 6px 16px rgba(0,0,0,.25)`
- **Storage:** theme key `sarvachakshu-theme`, values `light` or `dark`. With no stored value, follow `prefers-color-scheme`. Set `data-theme` on `<html>` before first paint.
- **Reduced motion:** `prefers-reduced-motion: reduce` means no anime.js animations, the Radar `paused`, and the sign-in pulse still (its clock keeps ticking).
- **Before sign-in:** nothing is fetched by the sign-in page except `/api/auth`. The `/gate/` bundle contains no app code or data.
- **Out of scope:** sign-in behaviour (codes, owner password, sessions, rate limit) and data, tagging and APIs.

## Review Focus

1. **A briefing link for a sector with no reports that day** (`#briefings?by=sector&pick=Weather`) shows Show all for Sectors, not an empty page. This is tested in Task 3.
2. **A malformed briefing hash** (`by=foo`, `pick=<script>`) falls back to Alert level / Show all and renders the pick only as text. This is tested in Task 3.
3. **No localStorage** (private mode, or storage throws): the theme still follows the device setting and the toggle works for the session. This is tested in Task 1.
4. **No WebGL** (old GPU, or blocked): the Radar fails quietly; the page renders and no error reaches the user. This is tested in Task 5.
5. **Switching theme while on the map page** redraws the India outline in the new colours. This is checked in Task 2, step 6.

---

### Task 1: Test harness, theme module, header toggle, no-flash script

**Files:**
- Modify: `package.json` (add devDeps `vitest`, `jsdom`, `@testing-library/react`; add script `"test": "vitest run"`)
- Create: `vitest.config.js` (environment `jsdom`)
- Create: `src/theme.js`
- Create: `src/theme.test.js`
- Modify: `index.html` (inline pre-paint script; `meta theme-color`)
- Modify: `src/App.jsx` (toggle button in header, after the bookmark link)

**Interfaces:**
- Produces:
  - `THEME_KEY = 'sarvachakshu-theme'`
  - `resolveTheme(stored: string|null, prefersDark: boolean) => 'light'|'dark'`
  - `readStoredTheme() => 'light'|'dark'|null` (never throws)
  - `applyTheme(theme) => void` (sets `document.documentElement.dataset.theme` and `meta[name=theme-color]` to the page background token: `#f2f8fd` light, `#06182a` dark)
  - `useTheme() => [theme, toggle]` (stores the choice and swallows storage errors)
  - `onThemeChange(cb) => unsubscribe` (fires after `applyTheme`; Tasks 2 and 5 use it)

- [ ] **Step 1: Install the test tools and add `vitest.config.js` and the `test` script.** Run `npm test`. Expected: "No test files found", exit 0 (or 1 with that message).
- [ ] **Step 2: Write the failing tests in `src/theme.test.js`:**
  - `resolveTheme('dark', false) === 'dark'`
  - `resolveTheme('light', true) === 'light'`
  - `resolveTheme(null, true) === 'dark'`
  - `resolveTheme(null, false) === 'light'`
  - `resolveTheme('purple', true) === 'dark'` (unknown value falls back to the device)
  - `readStoredTheme()` returns `null` when `localStorage.getItem` throws (stub it to throw)
  - `applyTheme('dark')` sets `document.documentElement.dataset.theme === 'dark'` and the theme-color meta content `#06182a`
  - an `onThemeChange` callback is called with `'light'` after `applyTheme('light')`
- [ ] **Step 3: Run `npm test`.** Expected: FAIL, module `./theme` not found.
- [ ] **Step 4: Implement `src/theme.js`** with the interface above.
- [ ] **Step 5: Run `npm test`.** Expected: all theme tests PASS.
- [ ] **Step 6: Add the pre-paint script to `index.html`** as an inline `<script>` before the module script. It reads `sarvachakshu-theme` in a try/catch, falls back to `matchMedia('(prefers-color-scheme: dark)')`, and sets `document.documentElement.dataset.theme`. This is the same logic as `resolveTheme`, kept inline so it runs before CSS.
- [ ] **Step 7: Add the header toggle in `App.jsx`:** `<button className="top-icon icon-button" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>`, showing lucide `Sun` in dark mode and `Moon` in light mode, size 17.
- [ ] **Step 8: Check it.** Run `npm run dev`, click the toggle and reload. Expected: `html[data-theme]` flips, survives the reload, and there is no flash of the other theme on reload.
- [ ] **Step 9: Commit:** `feat: theme module, header toggle, pre-paint theme script`.

### Task 2: Azure Sky tokens, one-layer stylesheet, anti-template sweep, fonts, map colours

The biggest task. `src/styles.css` has about 218 hard-coded colours in three stacked layers (base, "Editorial", and "OSINT console theme" from line ~448, plus a "Design system tokens" block at the end), many with `!important`. When it's done, each element has one rule and every colour comes from a token.

**Files:**
- Modify: `src/styles.css` (rewrite; keep `@import "tailwindcss";` first)
- Modify: `src/main.jsx` (import `@fontsource/playfair-display/600.css`, `/700.css`, `@fontsource/libre-franklin/400.css`, `/500.css`, `/600.css`, `/700.css`, `@fontsource/roboto-mono/400.css`, `/500.css`)
- Modify: `src/IndiaMap.jsx:42-55` (outline fill and stroke from tokens; redraw on theme change)
- Modify: markup in `src/App.jsx`, `src/Home.jsx`, `src/Pages.jsx` only where a banned pattern lives in markup (e.g. pill wrappers on static metadata, emoji)
- Create: `scripts/style-audit.mjs`

**Interfaces:**
- Consumes: `onThemeChange` from Task 1.
- Produces (CSS custom properties, defined for `:root, [data-theme=light]` and for `[data-theme=dark]`; names used by Tasks 3–6):
  - surfaces and text: `--bg --fg --title --panel --line --rule --muted`
  - accent: `--accent --accent-ink --on-accent --tint`
  - header: `--head --head-fg --head-muted`
  - alerts and market: `--high --elev --rout --up --dn`
  - depth and fonts: `--shadow --radius-panel: 10px --radius-control: 7px --font-head --font-body --font-mono`
  - plus `--level` / `--level-ink` on `.level-0|1|2` mapped to `--rout|--elev|--high`
- Produces (JS): `cssVar(name: string) => string` exported from `src/theme.js` (reads the computed value from `document.documentElement`). Add a unit test: `cssVar('--accent')` returns the value set on the root.

- [ ] **Step 1: Write `scripts/style-audit.mjs`.** It exits 1 and lists line numbers if `src/styles.css` contains:
  - a hex colour outside the two token blocks
  - `!important` (except inside `@media print`)
  - `backdrop-filter`, `conic-gradient`, `linear-gradient`, `radial-gradient`, `background-clip: text`
  - `border-left:` wider than 1px, `text-transform: uppercase`
  - a `box-shadow` that isn't `var(--shadow)` or `none`

  Add the npm script `"audit:styles": "node scripts/style-audit.mjs"`.
- [ ] **Step 2: Run `npm run audit:styles`.** Expected: FAIL with many findings, the baseline.
- [ ] **Step 3: Rewrite `src/styles.css`.** Start with the two token blocks from the spec table, then one rule set per component. Delete the stacked layers.
  - Header: solid `--head`.
  - Nav active state: a 2px underline in `--head-fg`.
  - Buttons: solid `--accent` for primary; otherwise `--panel` with a `--rule` border.
  - Focus outline: `2px solid var(--accent-ink)` at offset 3px.
  - Report rows, priority queue and briefing: hairline rows (`border-bottom: 1px solid var(--line)`), with no left stripes.
  - Severity: shown as a 7px square in `var(--level)` followed by the level word, as in the spec.
  - Monospace: only `time`, numbers and codes.
  - Print: plain black on white, no backgrounds.
- [ ] **Step 4: Run `npm run audit:styles`.** Expected: PASS, no findings.
- [ ] **Step 5: Change `IndiaMap.jsx`** to fill with `cssVar('--panel')` and stroke with `cssVar('--accent')`, by moving the draw into a function that is called on mount and from `onThemeChange` (unsubscribe on unmount).
- [ ] **Step 6: Check visually.** Run `npm run build && npm run dev`. In the browser, go through Overview, Map, Intel briefs, Markets, Sources, Analyst, Watchlist, Modules, an event-details dialog and the mobile filters dialog, in light and then dark. Expected:
  - no black or grey surfaces, and no text below AA (check body text with devtools contrast)
  - the map outline redraws when you toggle on the Map page
  - the access QR is still dark on white
- [ ] **Step 7: Commit:** `feat: Azure Sky tokens, single-layer stylesheet, anti-template sweep`.

### Task 3: Briefing logic and the Sectors / Alert level switch

**Files:**
- Create: `src/briefing.js`
- Create: `src/briefing.test.js`
- Modify: `src/Pages.jsx` (`Briefings`, currently around lines 114–145)
- Modify: `src/styles.css` (briefing classes only, using Task 2 tokens)

**Interfaces:**
- Consumes: report objects from `src/data.js`: `{ id, title, summary, topic, severity: 0|1|2, city, outlet?, reported: Date }`, and `topics`, `impact`.
- Produces:
  - `parseBriefView(params: URLSearchParams) => { by: 'alert'|'sector', pick: string }`
    - `by` defaults to `'alert'`
    - `pick` defaults to `'all'`
    - unknown `by` gives `'alert'`
    - `pick` must be `'all'`, `'2'`/`'1'`/`'0'` (alert) or a member of `topics` (sector), otherwise `'all'`
  - `briefOptions(reports, by, topics) => Array<{ value: string, label: string }>`
    - always starts with `{ value: 'all', label: 'Show all' }`
    - alert: High, Elevated, Routine (values `'2'`, `'1'`, `'0'`)
    - sector: only topics present in `reports`, in `topics` order
  - `groupBrief(reports, { by, pick }, topics) => Array<{ key: string, label: string, level?: 0|1|2, items: Report[] }>`
    - alert: groups High → Routine, each newest first
    - sector: groups in `topics` order, items by severity desc then newest
    - empty groups are dropped
    - a `pick` that matches nothing falls back to `'all'`

- [ ] **Step 1: Write the failing tests in `src/briefing.test.js`.** Use a fixture of 5 reports: High/Security, High/Weather, Elevated/Economy, Routine/Economy and Routine/Governance, with distinct `reported` times.
  - `groupBrief(r, {by:'alert',pick:'all'}, topics).map(g => g.label)` deep-equals `['High','Elevated','Routine']`
  - in that result, the High group's items are newest first
  - `groupBrief(r, {by:'sector',pick:'all'}, topics).map(g => g.key)` deep-equals `['Security','Weather','Economy','Governance']` (the `topics` order, absent ones dropped)
  - in that result, Economy's items are `[Elevated, Routine]`
  - `groupBrief(r, {by:'alert',pick:'1'}, topics)` returns one group, `Elevated`
  - **Review Focus 1:** `groupBrief(r, {by:'sector',pick:'Disaster'}, topics)` returns the same groups as `pick:'all'`
  - `briefOptions(r, 'sector', topics).map(o => o.value)` deep-equals `['all','Security','Weather','Economy','Governance']`
  - **Review Focus 2:** `parseBriefView(new URLSearchParams('by=foo&pick=<script>'))` deep-equals `{ by: 'alert', pick: 'all' }`
  - `parseBriefView(new URLSearchParams('by=sector&pick=Weather'))` deep-equals `{ by: 'sector', pick: 'Weather' }`
  - `groupBrief([], {by:'alert',pick:'all'}, topics)` deep-equals `[]`
- [ ] **Step 2: Run `npm test`.** Expected: FAIL, `./briefing` not found.
- [ ] **Step 3: Implement `src/briefing.js`** with the interface above.
- [ ] **Step 4: Run `npm test`.** Expected: all briefing tests PASS.
- [ ] **Step 5: Rewrite `Briefings` in `src/Pages.jsx`.**
  - **State:** read and write the view through the existing hash, `#briefings?by=…&pick=…`, using `routeState` / the `update` pattern from `App.jsx`. Pass `params` in as a prop from `App`.
  - **Header:** eyebrow `Open-source briefing · {start} – {end} IST` (`Synthetic briefing · …` when not live), then `<h2>India daily briefing</h2>`.
  - **Controls:** a segmented control `Sectors | Alert level` with a sliding `.seg-fill` element, then an options row labelled `Show:` or `Sector:` with text buttons (`aria-pressed`) and a 2px underline on the active one. Switching `by` resets `pick` to `'all'`.
  - **Body:** one `.brief-panel`. Each group heading is the label in `--level-ink` when it is an alert group, followed by the count as plain muted text, with a rule underneath. Each row is `time` (HH:MM, mono) | headline button (opens the report, as today) | quiet line.
  - **Quiet line:** `topic · city` when grouped by alert; a level square plus `impact[severity]` and `· city` when grouped by sector. The summary, where present, stays under the headline.
  - **Empty day:** "No reports in this period." with the archive still usable.
  - Keep the archive column and the "Print briefing" button.
- [ ] **Step 6: Check it.** Run `npm run dev` and open `#briefings`. Expected:
  - defaults to Alert level with High first
  - Sectors shows only the sectors present
  - choosing an option filters the list, and the URL hash updates
  - opening `#briefings?by=sector&pick=Weather` directly restores that view
  - Print preview shows the current view in black on white
- [ ] **Step 7: Commit:** `feat: Intel briefs Sectors / Alert level switch with wire-style rows`.

### Task 4: anime.js motion on Intel briefs

**Files:**
- Modify: `package.json` (dep `animejs@^4`)
- Create: `src/motion.js`
- Create: `src/motion.test.js`
- Modify: `src/Pages.jsx` (`Briefings` calls the motion helpers)

**Interfaces:**
- Consumes: the `.seg-fill`, option buttons and `.brief-panel` children from Task 3.
- Produces:
  - `reducedMotion() => boolean` (`matchMedia('(prefers-reduced-motion: reduce)').matches`, false if `matchMedia` is missing)
  - `cascadeIn(nodes: Element[]|NodeList) => void`: `translateY 16→0`, `opacity 0→1`, `delay: stagger(55)`, `duration 520`, `ease 'outCubic'`; does nothing when reduced
  - `fanIn(nodes) => void`: `translateX -10→0`, `opacity 0→1`, `stagger(40)`, `380`, `'outCubic'`; does nothing when reduced
  - `slideTo(fill: Element, target: Element, instant?: boolean) => void`: sets `translateX` and `width` to the target's `offsetLeft - 2` and `offsetWidth`, `520ms`, `'outBack(1.6)'`; sets them directly (no animation) when `instant` or reduced

- [ ] **Step 1: Write the failing tests in `src/motion.test.js`.** Mock the `animejs` module with `vi.mock` so `animate` is a spy.
  - with `matchMedia` stubbed to `{ matches: true }`, `cascadeIn([el])` does not call `animate`
  - with `{ matches: false }`, `cascadeIn([el])` calls `animate` once, with an options object whose `duration === 520`
  - `slideTo(fill, target, true)` sets `fill.style.width` to `target.offsetWidth + 'px'` and does not call `animate`
- [ ] **Step 2: Run `npm test`.** Expected: FAIL, `./motion` not found.
- [ ] **Step 3: Implement `src/motion.js`.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Wire the motion into `Briefings`** using a `useLayoutEffect` keyed on `[day, by, pick]`:
  - on first mount: `slideTo(instant)` + `cascadeIn(panel children)`
  - on a `by` change: `slideTo` + `fanIn(option buttons)` + `cascadeIn`
  - on a `pick` or `day` change: `cascadeIn`
- [ ] **Step 6: Check it in the browser,** then again with devtools Rendering → "prefers-reduced-motion: reduce". Expected: the cascade and slide match the approved mockup; with reduced motion, content appears instantly and the fill jumps.
- [ ] **Step 7: Commit:** `feat: briefing cascade and sliding switch with anime.js`.

### Task 5: React Bits Radar behind the site

**Files:**
- Create: `src/components/Radar/Radar.jsx` and `src/components/Radar/Radar.css`. Get these from React Bits, JS + CSS variant, through its shadcn/jsrepo registry. If the CLI isn't usable, copy them from the Code tab at https://reactbits.dev/backgrounds/radar. Install whatever packages that source imports.
- Create: `src/components/ThemedRadar.jsx`
- Create: `src/components/ThemedRadar.test.jsx`
- Modify: `src/App.jsx` (render `<ThemedRadar placement="site" />` as the first child of `.website`)
- Modify: `src/styles.css` (`.site-radar { position: fixed; inset: 0; z-index: 0; pointer-events: none }`; content above it with `position: relative; z-index: 1`; panels stay opaque)

**Interfaces:**
- Consumes: `useTheme` / `onThemeChange` and `reducedMotion` (Tasks 1 and 4).
- Produces: `ThemedRadar({ placement: 'site'|'gate' })`. It renders the Radar inside an error boundary (on error, render nothing). Props:
  - always: `mode="sweep"`, `color` = `#0b84d8` light / `#38b6ff` dark, `lightMode` = light, `grain={0}`, `fade={0.4}`, `paused` = reduced motion or `document.hidden` (listen to `visibilitychange`)
  - site: `centerX={0.75}`, `centerY={0.3}`, `opacity={0.45}`, `targets={4}`, `clutter={0.15}`, `mouseInteraction`
  - gate: `centerX={0.5}`, `centerY={0.5}`, `opacity={0.55}`, `targets={3}`
  - under 640px wide: `dpr={1}`, `targets={2}`
- These values are starting points; tune them by eye in both modes, within the spec's limits (faint, never behind text at full strength).

- [ ] **Step 1: Write the failing tests in `src/components/ThemedRadar.test.jsx`.** Mock `./Radar/Radar` as a component that records its props.
  - with `data-theme=dark`, `<ThemedRadar placement="site" />` passes `color '#38b6ff'` and `lightMode false`
  - with `data-theme=light`, it passes `lightMode true`
  - with reduced motion stubbed on, it passes `paused true`
  - **Review Focus 4:** when the mocked Radar throws during render, `<ThemedRadar />` renders nothing and does not throw (wrap it in a parent and assert the parent's text still renders)
- [ ] **Step 2: Run `npm test`.** Expected: FAIL, `ThemedRadar` not found.
- [ ] **Step 3: Install the Radar source** and implement `ThemedRadar.jsx`.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Mount it in `App.jsx`** and add the CSS.
- [ ] **Step 6: Check it.** Run `npm run dev` and look at every page in both modes. Expected: the radar shows only in the gaps between opaque panels, and the text is just as readable as without it. Then turn off WebGL (`chrome://flags` → disable WebGL, or block it in devtools) and reload. Expected: the site works, with no radar and no error overlay.
- [ ] **Step 7: Commit:** `feat: React Bits Radar background across the site`.

### Task 6: Sign-in page as its own bundle, with Radar and live pulse

**Files:**
- Create: `gate/index.html` (structure and copy from `public/gate.html`, with a `<div id="root">` for React)
- Create: `gate/main.jsx`
- Create: `gate/Gate.jsx`
- Create: `gate/gate.css`
- Create: `gate/clock.js`
- Create: `gate/clock.test.js`
- Create: `vite.gate.config.js`: `root: 'gate'`, `base: '/gate/'`, `publicDir: false`, `build.outDir: '../dist/gate'`, `build.emptyOutDir: true`, `server.fs.allow: ['..']`, React plugin
- Delete: `public/gate.html`
- Modify: `package.json` scripts:
  - `"build": "vite build && vite build --config vite.gate.config.js"`
  - `"vercel-build": "node scripts/migrate.mjs && npm run build"`
  - `"dev:gate": "vite --config vite.gate.config.js"`
- Modify: `middleware.js`:
  - matcher becomes `'/((?!gate/|api/auth|api/ingest|favicon\\.ico).*)'`
  - rewrite target becomes `new URL('/gate/', request.url)`
- Modify: `src/session.js`: the three `/gate.html` references become `/gate/` (keep `?expired=1`)
- Modify: `vercel.json`: add `"redirects": [{ "source": "/gate.html", "destination": "/gate/", "permanent": false }]` (old bookmarks keep working; Vercel passes the query string through)
- Create: `scripts/check-gate-bundle.mjs`

**Interfaces:**
- Consumes: `ThemedRadar` (Task 5), `resolveTheme` / `readStoredTheme` / `applyTheme` (Task 1), `reducedMotion` (Task 4), the CSS tokens (Task 2; copy the two token blocks into `gate/gate.css` or import a shared `src/tokens.css` that Task 2 split out; *builder's call, prefer the shared file*).
- Produces:
  - `formatIST(date: Date) => string`, which returns `'HH:MM:SS IST'` in `Asia/Kolkata`, 24-hour
  - `<Gate />`, with the same behaviour as today's `public/gate.html`:
    - six digit boxes with auto-advance and paste
    - code form posts `{ code }` to `/api/auth?action=code`
    - owner form posts `{ password }` to `/api/auth?action=owner`
    - the "Owner sign-in" / "Use access code" switch
    - `?expired=1` message, error text, rate-limit text
    - after success: `location.pathname === '/'` → `location.reload()`, otherwise `location.replace('/' + location.hash)`

- [ ] **Step 1: Write the failing test in `gate/clock.test.js`:** `formatIST(new Date('2026-12-03T09:02:07Z')) === '14:32:07 IST'`. Make sure `vitest.config.js` includes `gate/**/*.test.js`.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL, `./clock` not found.
- [ ] **Step 3: Implement `gate/clock.js`.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Build `Gate.jsx` and `gate.css`** to match `humanized-v1.html` (spec "Sign-in page" section).
  - **Layout:** `<ThemedRadar placement="gate" />` behind; a centred opaque panel (10px radius, one shadow, no blur).
  - **Panel contents:** brand (lucide `Eye` in an accent square, "Sarvachakshu" and the Devanagari line), heading "Enter access code", sub-text, the six digits, a solid "Verify" button, and the owner form as before.
  - **Footer row:** a hairline above it, then the dot with two rings (anime.js `scale [1,3]`, `opacity [.7,0]`, `duration 2000`, the second ring `delay 1000`, `loop: true`, `ease 'outQuad'`, skipped when reduced), "Receiving", and `<time>` showing `formatIST(now)` updated every 1000ms.
  - **Theme:** `main.jsx` runs `applyTheme(resolveTheme(readStoredTheme(), matchMedia(...).matches))` before rendering.
  - **Network:** the only requests are to `/api/auth`.
- [ ] **Step 6: Write `scripts/check-gate-bundle.mjs`.** It reads every file under `dist/gate/`, fails (exit 1) if any contains `India daily briefing`, `/api/reports`, `/api/feed`, `/api/markets` or `/api/preferences`, and fails if `dist/gate/index.html` is missing. Add the npm script `"check:gate": "node scripts/check-gate-bundle.mjs"`, and make `vercel-build` end with `&& npm run check:gate`.
- [ ] **Step 7: Build and check.** Run `npm run build && npm run check:gate`. Expected: both succeed; `dist/gate/index.html` and `dist/gate/assets/*` exist; `dist/assets/*` holds the app.
- [ ] **Step 8: Check the page.** Run `npm run dev:gate` and open `http://localhost:<port>/gate/`. Expected: the radar shows behind the panel in both modes (toggle by setting `localStorage['sarvachakshu-theme']` and reloading), the rings pulse, the clock ticks, the devtools network tab shows no requests other than the bundle, and pasting `123456` fills all six boxes.
- [ ] **Step 9: Commit:** `feat: sign-in page as its own bundle with Radar and live pulse`.

### Task 7: Whole-branch verification, push, PR

**Files:** none new.

- [ ] **Step 1: Run the full checks:** `npm test && npm run audit:styles && npm run build && npm run check:gate`. Expected: all pass.
- [ ] **Step 2: Push the branch and open a PR** against `main` describing the four parts and linking the spec and plan.
- [ ] **Step 3: Check the Vercel preview.** The owner signs in on the preview with an authenticator code, because the preview has no `OWNER_PASSWORD`. Then check:
  - the sign-in page loads with the radar and is reachable while signed out; `/gate/assets/*` loads without a cookie, and `/assets/*` returns 401 without one
  - signing in from `/#briefings?by=sector` lands on that view
  - `/gate.html?expired=1` redirects to `/gate/?expired=1` and shows the expiry message
  - every page renders correctly in both modes
- [ ] **Step 4: Report the results to the owner.** Merging to `main` (production) only happens with their approval.
