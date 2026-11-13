import { Dumbbell } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";

import { BackLink } from "../back-link";

export const metadata: Metadata = { title: "Workout" };

export default function LogWorkoutPage() {
  return (
    <>
      <TopBar className="justify-start gap-1">
        <BackLink />
        <PageTitle>Workout</PageTitle>
      </TopBar>
      <EmptyState icon={Dumbbell} title="Coming soon" />
    </>
  );
}
