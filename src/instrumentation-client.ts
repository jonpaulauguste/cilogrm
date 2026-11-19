import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/lib/sentry/options";

// Browser error reporting. No Session Replay or feedback widget: replays would
// record members' logs and meals, and the app promises no trackers.
Sentry.init({ ...sentryOptions, tracesSampleRate: 0.1 });

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
