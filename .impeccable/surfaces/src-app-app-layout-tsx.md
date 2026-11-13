---
version: 1
slug: "src-app-app-layout-tsx"
primary_target: "src/app/(app)/layout.tsx"
related_targets: []
---

# App shell (all signed-in tabs)

Mode: operate. Audience: lifters logging between sets and browsing friends afterwards.

## Direction contract

THESIS: cilogrm should feel like Instagram, with lifting as the content. Use familiar feed-app conventions at full craft. Refuse fitness-app neon, dashboards of rings, and novelty worlds.

OWN-WORLD: Pure black-and-white values, with no hue and no gradients. Geist for everything; numbers are bold, tabular and large. Hairline 1px dividers. State shows through value and form (outline vs filled icons, weight, opacity), never colour. Red appears only for destructive or error states.

STORY: Open the app, see today and your friends' sessions, tap + to log in seconds, and check your heatmap on Profile.

FIRST VIEWPORT: Lowercase wordmark top-left and activity icon top-right. Friends ring row, then a "today" strip of three numbers. Feed below, using empty states until there is data. A floating frosted pill tab bar sits 16px above the safe area.

FORM: Category standard (canon), chosen by the user over two dealt hands. seed:dac3d0a2074b6967

SIGNATURE: The tab bar compacts on scroll down (shrinks, icons tighten) and springs back on scroll up or when you stop at the top. Active tab shown as a filled icon; + opens a bottom drawer: Workout · Food.
