import { UtensilsCrossed } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";

import { BackLink } from "../back-link";

export const metadata: Metadata = { title: "Food" };

export default function LogFoodPage() {
  return (
    <>
      <TopBar className="justify-start gap-1">
        <BackLink />
        <PageTitle>Food</PageTitle>
      </TopBar>
      <EmptyState icon={UtensilsCrossed} title="Coming soon" />
    </>
  );
}
