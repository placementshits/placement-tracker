import { notFound, redirect } from "next/navigation";
import { PlacementGo } from "@/features/workspace-access/placement-go";
import { pageAccount } from "@/lib/account-access";

export default async function ScreenPage({ params }: { params: Promise<{ screen: string }> }) {
  const { screen } = await params;
  if (screen !== "apply" && screen !== "dashboard" && screen !== "leaderboard") notFound();
  const access = await pageAccount();
  if ((screen === "dashboard" || screen === "leaderboard") && !access.accountId) redirect("/apply");
  return <PlacementGo screen={screen} {...access} />;
}
