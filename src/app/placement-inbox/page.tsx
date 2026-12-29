import Link from "next/link";
import { configuredMailProviders } from "@/features/placement-inbox/mail-provider";
import { PlacementInbox } from "@/features/placement-inbox/placement-inbox";
import { nangoInboxReady, usesNangoInbox } from "@/lib/nango-inbox";
import { workspaceAccountId } from "@/lib/account-access";
import { clerkConfigured, workspaceBackend } from "@/lib/storage-mode";
import brandStyles from "@/features/workspace-access/campus-track.module.css";

export const metadata = { title: "Placement Inbox | CampusTrack" };

export default async function MailInboxPage({ searchParams }: { searchParams: Promise<{ mail?: string }> }) {
  const [accountId, params] = await Promise.all([workspaceAccountId(), searchParams]);
  const nango = usesNangoInbox();
  return <>
    <header className="topbar"><div className="topbar-inner">
      <Link className={brandStyles.brand} href="/">CampusTrack</Link>
      <Link className="secondary" href={accountId ? "/dashboard" : "/apply"}>{accountId ? "Dashboard" : "Start Tracking"}</Link>
    </div></header>
    <PlacementInbox key={accountId ?? "guest"} accountId={accountId} storage={workspaceBackend()}
      canSignIn={clerkConfigured()} nango={nango}
      available={nango ? (nangoInboxReady() ? ["nango-gmail", "nango-outlook"] : []) : configuredMailProviders()}
      callback={nango ? undefined : params.mail} />
  </>;
}
