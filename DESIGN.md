---
name: cilogrm
description: Instagram-grade black & white feed app for lifting, eating and logging with friends.
colors:
  ink: "#000000"
  paper: "#ffffff"
  ink-muted-light: "oklch(0.48 0 0)"
  ink-muted-dark: "oklch(0.68 0 0)"
  surface-secondary-light: "oklch(0.96 0 0)"
  surface-secondary-dark: "oklch(0.2 0 0)"
  surface-card-dark: "oklch(0.13 0 0)"
  hairline-light: "oklch(0.92 0 0)"
  hairline-dark: "oklch(1 0 0 / 12%)"
  glass-light: "oklch(1 0 0 / 72%)"
  glass-dark: "oklch(0.18 0 0 / 62%)"
  destructive: "oklch(0.577 0.245 27.325)"
typography:
  wordmark:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 800
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    letterSpacing: "-0.025em"
  empty-title:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
  stat:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "18-20px"
    fontWeight: 700
    fontFeature: "tabular-nums"
  body:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
  caption:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
rounded:
  base: "12px"
  card: "16px"
  pill: "9999px"
  heat-cell: "3px"
spacing:
  gutter: "16px"
  section: "16-20px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
  tab-bar:
    backgroundColor: "{colors.glass-light}"
    rounded: "{rounded.pill}"
    height: "64px (48px compact)"
    width: "min(21rem, 100% - 2rem)"
  log-button:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    size: "44px (36px compact)"
  search-field:
    backgroundColor: "{colors.surface-secondary-light}"
    rounded: "{rounded.base}"
    height: "40px"
---

# Design System: cilogrm

## Overview

**Creative North Star: "Instagram, but the posts are lifts"**

cilogrm executes the category standard on purpose: in the direction round the user chose the familiar feed-app idiom over distinctive worlds. Craft lives in precision, not novelty: pure black and white, a floating frosted tab bar that gets out of the way while you scroll, numbers set bold and tabular, and almost no words.

The theme follows the operating system by default (Settings → Appearance can force Light or Dark). Daylight gym floors get white; late-night scrolling gets true black. Both are the same system inverted: every token is written once as `light-dark(<light>, <dark>)`, and `color-scheme` (from the OS or the `.light`/`.dark` class the server renders from a cookie) picks the side.

**Key Characteristics:**

- Hue-free palette: every token has chroma 0, except `destructive`.
- Icon-only primary navigation, with the active tab shown by a **filled** icon.
- Empty states over fake content. No fabricated activity, ever.
- Numbers lead and labels whisper: bold tabular figures over 12px muted captions.

## Colors

### Primary

- **Ink** (`#000` light / `oklch(0.98 0 0)` dark): text, primary buttons, the Log button and active icons.

### Neutral

- **Paper** (`#fff` light / `#000` dark): the ground.
- **Secondary surface** (`oklch(0.96)` / `oklch(0.2)`): search field, drawer tiles, empty heat cells and the avatar placeholder.
- **Muted ink** (`oklch(0.48)` / `oklch(0.68)`): captions and hints. Passes 4.5:1 on paper in both themes.
- **Hairline** (`oklch(0.92)` / white at 12%): every divider and border, 1px only.
- **Glass** (paper at 72% / `oklch(0.18)` at 62%): the tab bar only, with a backdrop blur.

### Named Rules

**The No Hue Rule.** State is carried by value, weight and form (filled vs outline, opacity steps), never colour. Red (`destructive`) is reserved for errors and irreversible actions. The only other colour is Google's four-colour "G" on the sign-in button, which Google's branding guidelines require; it sits on a small white disc so the button itself stays ink.

**The Foreground Ramp Rule.** Intensity scales (the heatmap) are opacity steps of the foreground: secondary, then 25%, 50%, 75% and 100%. They invert correctly in dark mode with no extra tokens.

## Typography

Geist (self-hosted via `next/font`) is the only family. Geist Mono is loaded but reserved for code or measurement, never decoration.

### Hierarchy

- **Wordmark:** 26px / 800 / -0.04em, always lowercase `cilogrm`.
- **Page title:** 22px / 700 / tight tracking, one per screen in the top bar.
- **Empty-state title:** 20px / 700.
- **Stat value:** 18–20px / 700 / tabular numerals.
- **Body:** 16px (inputs are 16px so iOS doesn't zoom on focus).
- **Caption:** 12px muted. Single lowercase words ("streak", "kcal").

### Named Rules

**The Few Words Rule.** A screen gets at most one title and one short hint. Prefer an icon or a number to a sentence.

## Layout

- **Mobile-first column:** max-width 32rem (`max-w-lg`), centred, with a 16px gutter.
- **Content clearance:** content pads its bottom by the safe area plus 5.5rem, so the floating tab bar never covers the last item.
- **Top bar:** sticky, solid background, 56px tall plus the top safe-area inset.
- **Desktop (≥1024px):** the tab bar is replaced by a 240px labelled sidebar (wordmark, search field, Home · Activity · Profile · Settings, a full-width ink **Log** pill, and you pinned to the bottom), as Instagram and Hevy do on the web. The column centres in the remaining space.
- **Wide (≥1280px):** a page may add a right-hand panel by rendering an element with `data-aside`; the column widens to 56rem only on those pages (Home shows your profile card).
- **Wide content:** horizontal content (heatmap, friend rings) scrolls sideways and starts anchored at the newest item.

## Elevation & Depth

The app is flat except for one floating layer.

- **The tab bar:** glass fill, `backdrop-blur-xl`, `backdrop-saturate-150`, a hairline glass border, and the shadow `0 8px 32px -8px rgb(0 0 0 / 0.25)`.
- **Drawers:** sit on a 10% black overlay with a slight blur.

Nothing else casts a shadow.

## Shapes

- **Pill** (full radius): tab bar, primary buttons, Log button and avatars.
- **Card** (16px): the today strip and drawer tiles.
- **Base** (12px): inputs.
- **Heat cells:** 3px.
- No other radii, and no sharp-cornered buttons.

## Components

### Buttons

- **Primary:** ink pill, paper text, 14px/600, `px-5 py-2.5`. Scales to 0.95 on press.
- No secondary or outline variants exist yet; add them only when a screen needs one.

### Inputs / Fields

- **Search:** 40px tall, secondary surface fill, no border, 12px radius, leading 16px icon. Focus shows a 2px ring.

### Navigation

- **Tab bar:** five icon-only tabs: Home, Search, **Log (+)**, Activity, Profile.
  - Each tab has an `aria-label`; the active one gets `aria-current="page"` and a filled icon with a heavier stroke.
  - Log is a filled ink circle that opens a bottom drawer (Workout · Food).
  - **Compaction:** scrolling down more than 8px shrinks the bar to 48px and the icons to 22px. Scrolling up, or reaching the top 24px of the page, restores it.
  - Timing is 300ms with `--ease-out-expo` (`cubic-bezier(0.16, 1, 0.3, 1)`); there is no transition under reduced motion.

- **Sidebar (lg+):** 44px rows, icon + 15px label, active row is semibold with a filled icon; hover fills with the secondary surface.

### Segmented Control

Settings choices (Appearance): a secondary-surface track with a 4px inset; the selected option is a paper (background) tile with a soft 1px shadow, semibold label and heavier icon stroke. Implemented as a form of submit buttons with `aria-pressed`, so it works before JavaScript loads.

### Empty State (signature)

An outlined icon in a 2px ink ring (80px), a 20px bold title, an optional one-line muted hint, and at most one primary pill action.

### Heatmap (signature)

53 Sunday-first week columns of 12px cells with a 3px gap, using the foreground opacity ramp. Days in the future are blank. A "less ■■■■■ more" legend sits right-aligned beneath.

## Do's and Don'ts

### Do:

- Do show state with filled vs outline icons and weight, never colour.
- Do use tabular numerals for every figure.
- Do keep one title and at most one hint per screen.
- Do keep inputs at 16px or larger.
- Do test all three appearance modes (System, Light, Dark); every token is a `light-dark()` pair.

### Don't:

- Don't use gradients anywhere, including gradient text or tinted fades.
- Don't introduce a hue (no lime, blue or brand accent); `destructive` is for errors only.
- Don't use glass anywhere except the tab bar.
- Don't put a kicker or eyebrow label above a heading.
- Don't show fabricated activity, users or numbers. Use the empty state.
- Don't ship disabled placeholder controls. Omit a control until it works.
