"use client";

import { Dumbbell, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

const options = [
  { href: "/log/workout", label: "Workout", icon: Dumbbell },
  { href: "/log/food", label: "Food", icon: UtensilsCrossed },
] as const;

/** Bottom sheet behind the centre "+" tab: choose what to log. */
export function LogDrawer({ trigger }: { trigger: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        // The drawer hides the page (and the trigger) from assistive tech while
        // open; release focus first so it isn't left on a hidden element.
        if (next && document.activeElement instanceof HTMLElement) document.activeElement.blur();
        setOpen(next);
      }}
    >
      <DrawerTrigger asChild>{trigger}</DrawerTrigger>
      <DrawerContent className="pb-[max(env(safe-area-inset-bottom),1rem)] sm:mx-auto sm:max-w-lg">
        <DrawerTitle className="sr-only">Log</DrawerTitle>
        <DrawerDescription className="sr-only">Choose what to log</DrawerDescription>
        <div className="mx-auto grid w-full max-w-lg grid-cols-2 gap-3 p-4">
          {options.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="flex aspect-[4/3] flex-col items-center justify-center gap-3 rounded-2xl bg-secondary transition-transform duration-150 active:scale-[0.97]"
            >
              <Icon className="size-8" strokeWidth={1.75} aria-hidden />
              <span className="text-base font-semibold">{label}</span>
            </Link>
          ))}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
