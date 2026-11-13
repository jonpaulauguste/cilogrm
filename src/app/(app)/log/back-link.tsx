import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function BackLink() {
  return (
    <Link href="/" aria-label="Back" className="-ml-2 grid size-10 place-items-center rounded-full">
      <ChevronLeft className="size-7" strokeWidth={1.75} aria-hidden />
    </Link>
  );
}
