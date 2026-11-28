import { ChevronRight } from "lucide-react";
import Link from "next/link";

/** The "In progress → Resume" banner shown wherever a workout can be started. */
export function ResumeCard({ workout }: { workout: { id: string; name: string } }) {
  return (
    <Link
      href={`/workout/${workout.id}`}
      className="mx-4 mb-4 flex items-center justify-between rounded-2xl bg-primary px-4 py-3.5 text-primary-foreground"
    >
      <span>
        <span className="block text-xs opacity-70">In progress</span>
        <span className="font-semibold">{workout.name}</span>
      </span>
      <span className="flex items-center gap-1 text-sm font-semibold">
        Resume <ChevronRight className="size-4" aria-hidden />
      </span>
    </Link>
  );
}
