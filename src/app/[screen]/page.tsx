import { notFound, redirect } from "next/navigation";
import { CampusTrack } from "@/features/workspace-access/campus-track";
import { configuredMailProviders } from "@/features/placement-inbox/mail-provider";
import { pageAccount } from "@/lib/account-access";
import { legacyDemoToImport } from "@/lib/local-database";

export default async function ScreenPage({ params }: { params: Promise<{ screen: string }> }) {
  const { screen } = await params;
  if (screen !== "apply" && screen !== "dashboard" && screen !== "leaderboard") notFound();
  const access = await pageAccount();
  if ((screen === "dashboard" || screen === "leaderboard") && !access.accountId) redirect("/apply");
  let canImportDemo = false;
  if (screen === "dashboard" && access.accountId && access.workspaceStorage === "sqlite") {
    try { canImportDemo = Boolean(legacyDemoToImport(access.accountId)); } catch { /* The dashboard reports storage errors separately. */ }
  }
  return <CampusTrack screen={screen} {...access} canImportDemo={canImportDemo}
    gmailConfigured={screen === "dashboard" && configuredMailProviders().includes("google")} />;
}
