import Link from "next/link";

import { progress } from "./macros";
import type { MacroTargets, MacroTotals } from "./types";

const fmt = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

/** Calories as a ring; ink on a secondary track (no hues, per DESIGN.md). */
function KcalRing({ value, target }: { value: number; target: number | null }) {
  const size = 112;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const fraction = progress(value, target);
  const remaining = target ? target - value : null;

  return (
    <div className="relative grid size-28 shrink-0 place-items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 -rotate-90"
        role="img"
        aria-label={
          target
            ? `${fmt.format(value)} of ${fmt.format(target)} kcal`
            : `${fmt.format(value)} kcal`
        }
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-secondary"
        />
        {fraction > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - fraction)}
            className="stroke-foreground transition-[stroke-dashoffset] duration-500"
          />
        )}
      </svg>
      <div className="text-center" aria-hidden>
        <div className="text-xl leading-none font-bold tracking-tight tabular-nums">
          {fmt.format(value)}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">
          {remaining === null
            ? "kcal"
            : remaining >= 0
              ? `${fmt.format(remaining)} left`
              : `${fmt.format(-remaining)} over`}
        </div>
      </div>
    </div>
  );
}

function MacroBar({
  label,
  value,
  target,
}: {
  label: string;
  value: number;
  target: number | null;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums">
          {fmt.format(value)}
          {target ? <span className="font-normal text-muted-foreground"> / {target}g</span> : "g"}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
        <div
          className="h-full rounded-full bg-foreground transition-[width] duration-500"
          style={{ width: `${progress(value, target) * 100}%` }}
        />
      </div>
    </div>
  );
}

/** The day at a glance: calories ring + protein / carbs / fat bars. */
export function MacroSummary({ totals, targets }: { totals: MacroTotals; targets: MacroTargets }) {
  const hasTargets = Object.values(targets).some((t) => t !== null);
  return (
    <section aria-label="Totals" className="mx-4 rounded-2xl border p-4">
      <div className="flex items-center gap-5">
        <KcalRing value={totals.kcal} target={targets.kcal} />
        <div className="flex-1 space-y-2.5">
          <MacroBar label="Protein" value={totals.protein} target={targets.protein} />
          <MacroBar label="Carbs" value={totals.carbs} target={targets.carbs} />
          <MacroBar label="Fat" value={totals.fat} target={targets.fat} />
        </div>
      </div>
      {!hasTargets && (
        <Link href="/settings#nutrition" className="mt-3 block text-center text-sm font-semibold">
          Set targets
        </Link>
      )}
    </section>
  );
}
