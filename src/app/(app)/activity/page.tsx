import { Heart } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/shell/empty-state";
import { PageTitle, TopBar } from "@/components/shell/top-bar";

export const metadata: Metadata = { title: "Activity" };

export default function ActivityPage() {
  return (
    <>
      <TopBar>
        <PageTitle>Activity</PageTitle>
      </TopBar>
      <EmptyState icon={Heart} title="Nothing yet" hint="Likes, follows and PRs land here." />
    </>
  );
}
