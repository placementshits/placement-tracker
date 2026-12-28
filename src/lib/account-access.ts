import { auth, currentUser } from "@clerk/nextjs/server";
import { clerkConfigured, workspaceBackend } from "@/lib/storage-mode";

export async function workspaceIdentity() {
  return clerkConfigured() ? await auth() : null;
}

export async function workspaceAccountId() {
  return (await workspaceIdentity())?.userId ?? null;
}

export async function pageAccount() {
  const accountId = await workspaceAccountId();
  const account = accountId ? await currentUser().catch(() => null) : null;
  return { accountId, accountName: account?.fullName ?? "", clerkReady: clerkConfigured(), workspaceStorage: workspaceBackend() };
}
