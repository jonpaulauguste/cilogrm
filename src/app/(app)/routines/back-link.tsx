import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function RoutineBackLink() {
  return (
    <Link
      href="/log/workout"
      aria-label="Back to routines"
      className="-ml-2 grid size-10 place-items-center rounded-full"
    >
      <ChevronLeft className="size-7" strokeWidth={1.75} aria-hidden />
    </Link>
  );
}
