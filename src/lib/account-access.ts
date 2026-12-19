import { auth, currentUser } from "@clerk/nextjs/server";
import { clerkConfigured, sqliteTrackingEnabled } from "@/lib/storage-mode";

export async function workspaceAccountId() {
  if (!clerkConfigured()) return null;
  const { userId } = await auth();
  return userId;
}

export async function pageAccount() {
  const accountId = await workspaceAccountId();
  const account = accountId ? await currentUser().catch(() => null) : null;
  return { accountId, accountName: account?.fullName ?? "", clerkReady: clerkConfigured(), workspaceEnabled: sqliteTrackingEnabled() };
}
