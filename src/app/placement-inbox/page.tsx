import Link from "next/link";
import { configuredMailProviders } from "@/features/placement-inbox/mail-provider";
import { PlacementInbox } from "@/features/placement-inbox/placement-inbox";
import { workspaceAccountId } from "@/lib/account-access";
import { clerkConfigured, workspaceBackend } from "@/lib/storage-mode";
import brandStyles from "@/features/workspace-access/campus-track.module.css";

export const metadata = { title: "Placement Inbox | CampusTrack" };

export default async function MailInboxPage({ searchParams }: { searchParams: Promise<{ mail?: string }> }) {
  const [accountId, params] = await Promise.all([workspaceAccountId(), searchParams]);
  return <>
    <header className="topbar"><div className="topbar-inner">
      <Link className={brandStyles.brand} href="/">CampusTrack</Link>
      <Link className="secondary" href={accountId ? "/dashboard" : "/apply"}>{accountId ? "Dashboard" : "Start Tracking"}</Link>
    </div></header>
    <PlacementInbox key={accountId ?? "guest"} accountId={accountId} storage={workspaceBackend()}
      canSignIn={clerkConfigured()} available={configuredMailProviders()} callback={params.mail} />
  </>;
}
