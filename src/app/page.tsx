import { CalendarDays, Dumbbell, UtensilsCrossed } from "lucide-react";

import { Button } from "@/components/ui/button";
import { brand } from "@/lib/brand";

const features = [
  { icon: Dumbbell, title: "Workouts", body: "Log sets, reps and weight in seconds." },
  { icon: CalendarDays, title: "Consistency", body: "A year of training at a glance." },
  { icon: UtensilsCrossed, title: "Nutrition", body: "Calories and macros, scan a barcode." },
] as const;

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-10 px-6 pt-[max(env(safe-area-inset-top),3rem)] pb-[max(env(safe-area-inset-bottom),2rem)]">
      <header className="space-y-3">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          {brand.shortName}
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-balance">
          Show up. Log it. Watch the squares fill in.
        </h1>
        <p className="text-muted-foreground">{brand.description}</p>
      </header>

      <ul className="space-y-3">
        {features.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex items-start gap-4 rounded-xl border bg-card p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Icon className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-medium">{title}</h2>
              <p className="text-sm text-muted-foreground">{body}</p>
            </div>
          </li>
        ))}
      </ul>

      <Button size="lg" className="h-12 w-full text-base" disabled>
        Sign in — coming soon
      </Button>
    </main>
  );
}
