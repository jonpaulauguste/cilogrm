---
name: cilogrm
description: Instagram-grade black & white feed app for lifting, eating and logging with friends.
colors:
  ink-light: "#111111"
  ink-dark: "#f3f3f3"
  paper-light: "#fafafa"
  paper-dark: "#111111"
  card-light: "#ffffff"
  card-dark: "#1a1a1a"
  raised-light: "#ffffff"
  raised-dark: "#333333"
  surface-secondary-light: "#f0f0f0"
  surface-secondary-dark: "#222222"
  ink-muted-light: "#666666"
  ink-muted-dark: "#a3a3a3"
  hairline-light: "#e5e5e5"
  hairline-dark: "rgb(255 255 255 / 10%)"
  glass-light: "rgb(250 250 250 / 75%)"
  glass-dark: "rgb(30 30 30 / 65%)"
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

The theme follows the operating system by default (Settings → Appearance can force Light or Dark). Daylight gym floors get off-white; late-night scrolling gets near-black. Both are the same system inverted: every token is written once as `light-dark(<light>, <dark>)`, and `color-scheme` (from the OS or the `.light`/`.dark` class the server renders from a cookie) picks the side.

**Key Characteristics:**

- Hue-free palette: every token has chroma 0, except `destructive`.
- Icon-only primary navigation, with the active tab shown by a **filled** icon.
- Empty states over fake content. No fabricated activity, ever.
- Numbers lead and labels whisper: bold tabular figures over 12px muted captions.

## Colors

Never pure `#000` or `#FFF`. Pure extremes cause harsh contrast and OLED "halation" (bright text smearing over black while scrolling); near-black and off-white read the same but sit easier on the eye. Every text pairing below meets WCAG AA (≥4.5:1).

### Primary

- **Ink** (`#111111` light / `#F3F3F3` dark): text, primary buttons, the Log button and active icons. 18:1 / 17:1 on paper.

### Neutral

- **Paper** (`#FAFAFA` / `#111111`): the ground.
- **Card** (`#FFFFFF` / `#1A1A1A`): sheets, drawers, popovers. One step lifted from paper.
- **Raised** (`#FFFFFF` / `#333333`): the selected segment in a segmented control. Always _lighter_ than its track, so it reads as lifted in both themes.
- **Secondary surface** (`#F0F0F0` / `#222222`): search field, drawer tiles, segmented-control tracks, the avatar placeholder.
- **Muted ink** (`#666666` / `#A3A3A3`): captions and hints. At least 5:1 on paper and on secondary surfaces.
- **Hairline** (`#E5E5E5` / white at 10%): every divider and border, 1px only.
- **Glass** (paper at 75% / `#1E1E1E` at 65%): the tab bar only, with a backdrop blur.

### Named Rules

**The No Hue Rule.** State is carried by value, weight and form (filled vs outline, opacity steps), never colour. Red (`destructive`) is reserved for errors and irreversible actions. The only other colour is Google's four-colour "G" on the sign-in button, which Google's branding guidelines require; it sits on a small white disc so the button itself stays ink.

**The Foreground Ramp Rule.** Intensity scales (the heatmap) and loading skeletons are opacity steps of the foreground: 8% for empty or placeholder, then 25%, 50%, 75% and 100%. They invert correctly in dark mode with no extra tokens.

### Macro data colours (the one deliberate exception)

Nutrition needs four quantities told apart at a glance, which value and weight alone can't do in a ring and three bars. Each macro gets one hue, used **only** to encode that macro's data: ring and bar fills, and the small legend dot beside its label. Never for buttons, links, backgrounds, icons or text. Numbers stay ink.

| Token             | Light     | Dark      | Meaning  |
| ----------------- | --------- | --------- | -------- |
| `--macro-kcal`    | `#d9480f` | `#ff8a4c` | Calories |
| `--macro-protein` | `#3b5bdb` | `#7c9cff` | Protein  |
| `--macro-carbs`   | `#0c8599` | `#3bc9db` | Carbs    |
| `--macro-fat`     | `#9c36b5` | `#da77f2` | Fat      |

All are ≥4:1 against background and card in both themes (WCAG non-text contrast needs 3:1). Hue is never the only cue: every coloured mark sits next to its label. Red is avoided so these never read as `destructive`.

### The notification dot (the second deliberate exception)

The Activity heart shows a 10px `destructive`-red dot with a 2px background ring when something has happened since you last opened Activity. This is the one place red means "new" rather than "error": the user asked for it, and it is the convention every feed app has trained people on. It appears nowhere else, never carries a number, and hides while you are on Activity. The link's accessible name gains ", new", so it is never colour alone.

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
  - **Tab pop:** the newly active icon dips to 82% and springs back (`--animate-tab-pop`, 320ms, `--ease-spring`) as it fills in, like Instagram.

- **Sidebar (lg+):** 44px rows, icon + 15px label, active row is semibold with a filled icon; hover fills with the secondary surface.

### Segmented Control

Settings choices (Appearance): a secondary-surface track with a 4px inset; the selected option is a **raised** tile with a soft 1px shadow, semibold label and heavier icon stroke. Implemented as a form of submit buttons with `aria-pressed`, so it works before JavaScript loads. While saving, the tapped option looks selected immediately and swaps its icon for a spinner.

### Empty State (signature)

An outlined icon in a 2px ink ring (80px), a 20px bold title, an optional one-line muted hint, and at most one primary pill action.

### Heatmap (signature)

Sunday-first week columns that always fit their container: columns share the width (`1fr`) and cells are square, with a 3px gap and 3px radius. Profile shows the last 26 weeks (about 11px cells on a phone); a full 53-week year would shrink cells to about 6px, so the year view gets its own screen. Month labels sit over the column containing the 1st; weekday labels show M, W and F only. Below the grid: "**N** days" on the left and a "less ■■■■■ more" legend on the right. Days in the future are blank.

### Progress chart

One exercise over time, drawn as SVG like the heatmap. A single 2px ink line, one point per session, spaced evenly by session. Ordinary sessions are hollow dots and **records are filled**: form, not hue. The y-axis has round ticks on hairlines and doesn't start at zero. The headline above shows the latest session, or the one under your finger, with a filled "PR" pill when it was a record. A metric switch (Best set · Est. 1RM · Volume) uses the segmented control. One series and one axis, so there is no legend; an "All sessions" table sits underneath.

### PR pill

A filled ink pill reading "PR" (11px bold) beside an exercise's best set in a post, and beside the headline on a chart. Never coloured.

### Comments

A speech-bubble button with a count sits beside the heart. It opens a sheet: the thread (avatar, bold username, text, age) and a pill input with a circular ink send button pinned to the bottom.

### Loading states

- **Navigation:** every screen has a `loading.tsx` skeleton that mirrors its real layout, so content arrives without a jump. Skeleton blocks use foreground at 8% and pulse gently (still under Reduce Motion). The container carries `aria-busy`.
- **Actions:** buttons show a spinner plus a short "-ing…" label while their action runs. The spinner keeps turning under Reduce Motion because it's essential status, not decoration.
- **Pull to refresh:** in the installed app only (browsers already have their own). A card-coloured circle follows the finger at half speed; the arrow flips once the pull is far enough, then becomes a spinner while the screen re-fetches.

### Page transition

Each screen fades in and rises 6px over 220ms (`--animate-page-in`, `--ease-out-expo`) via `(app)/template.tsx`. It's subtle enough that tab switching still feels instant, and it's off under Reduce Motion.

### Launch screen

iOS home-screen launches show the dumbbell mark (26% of the short side) centred on `#111111`. There is one image per iPhone screen class, generated at build time (`src/app/splash`). Android builds its launch screen from the manifest icon and background colour.

## Do's and Don'ts

### Do:

- Do show state with filled vs outline icons and weight, never colour.
- Do use tabular numerals for every figure.
- Do keep one title and at most one hint per screen.
- Do keep inputs at 16px or larger.
- Do test all three appearance modes (System, Light, Dark); every token is a `light-dark()` pair.

### Don't:

- Don't use gradients anywhere, including gradient text or tinted fades.
- Don't introduce a hue (no lime, blue or brand accent); `destructive` is for errors only. The two exceptions are the four macro data colours, only for nutrition data, and the notification dot on the Activity heart.
- Don't use glass anywhere except the tab bar.
- Don't put a kicker or eyebrow label above a heading.
- Don't show fabricated activity, users or numbers. Use the empty state.
- Don't ship disabled placeholder controls. Omit a control until it works.
