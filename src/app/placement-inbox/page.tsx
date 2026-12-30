import { configuredMailProviders } from "@/features/placement-inbox/mail-provider";
import { PlacementInbox } from "@/features/placement-inbox/placement-inbox";
import { nangoInboxReady, usesNangoInbox } from "@/lib/nango-inbox";
import { workspaceAccountId } from "@/lib/account-access";
import { clerkConfigured, workspaceBackend } from "@/lib/storage-mode";

export const metadata = { title: "Placement Inbox | PlacementGo" };

export default async function MailInboxPage({ searchParams }: { searchParams: Promise<{ mail?: string }> }) {
  const [accountId, params] = await Promise.all([workspaceAccountId(), searchParams]);
  const nango = usesNangoInbox();
  return <PlacementInbox key={accountId ?? "guest"} accountId={accountId} storage={workspaceBackend()}
      canSignIn={clerkConfigured()} nango={nango}
      available={nango ? (nangoInboxReady() ? ["nango-gmail", "nango-outlook"] : []) : configuredMailProviders()}
      callback={nango ? undefined : params.mail} />;
}
