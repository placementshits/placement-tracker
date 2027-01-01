import { NextResponse } from "next/server";
import { workspaceSchema } from "@/lib/workspace-schema";
import { workspaceAccountId } from "@/lib/account-access";
import { readPostgresActivity, readPostgresWorkspace, writePostgresWorkspace } from "@/lib/postgres-workspace";
import { postgresConfig } from "@/lib/postgres-config.mjs";
import { refreshPostgresLeaderboardName } from "@/lib/postgres-leaderboard";
import { countedStatuses } from "@/features/leaderboard/application-ranking";
import type { Application } from "@/features/applications/models";
import { trackerOrigin } from "@/lib/storage-mode";

const limit = 2 * 1024 * 1024;
const headers = { "Cache-Control": "private, no-store" };

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers });
}

function failure(status: number, error: string) {
  return json({ error }, status);
}

async function syncLeaderboardName(accountId: string, applications: Application[]) {
  if (!applications.some(({ status }) => countedStatuses.some(counted => counted === status))) return;
  await refreshPostgresLeaderboardName(accountId).catch(() => {});
}

async function access(request: Request) {
  const origin = trackerOrigin();
  if (!origin) return failure(503, "Tracker storage is not configured.");
  const accountId = await workspaceAccountId();
  if (!accountId) return failure(401, "Sign in again to access your tracker.");
  if (request.headers.get("x-workspace-account") !== accountId) return failure(403, "The signed-in account changed. Reload before continuing.");
  if (!postgresConfig()) return failure(503, "PostgreSQL is not configured.");
  return { origin, accountId };
}

async function workspacePayload(request: Request) {
  if (Number(request.headers.get("content-length")) > limit) return failure(413, "The tracker data exceeds the storage limit.");
  const reader = request.body?.getReader();
  if (!reader) return failure(400, "Missing tracker data.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return failure(413, "The tracker data exceeds the storage limit.");
      }
      body += decoder.decode(value, { stream: true });
    }
    const parsed = workspaceSchema.safeParse(JSON.parse(body + decoder.decode()));
    return parsed.success ? parsed.data : failure(400, "Some tracker fields are invalid or exceed their limits.");
  } catch {
    return failure(400, "The tracker request could not be read.");
  }
}

export async function GET(request: Request) {
  const auth = await access(request);
  if (auth instanceof Response) return auth;
  try {
    if (new URL(request.url).searchParams.get("view") === "activity") {
      return json({ events: await readPostgresActivity(auth.accountId) });
    }
    const { inboxReviewCount, ...workspace } = await readPostgresWorkspace(auth.accountId);
    const checked = workspaceSchema.safeParse(workspace);
    if (!checked.success) return failure(500, "Your saved tracker data could not be read.");
    await syncLeaderboardName(auth.accountId, checked.data.applications);
    return json({ ...checked.data, inboxReviewCount });
  } catch { return failure(503, "The database could not be read."); }
}

export async function PUT(request: Request) {
  const auth = await access(request);
  if (auth instanceof Response) return auth;
  if (request.headers.get("origin") !== auth.origin) return failure(403, "The save request must come from this site.");
  const draft = await workspacePayload(request);
  if (draft instanceof Response) return draft;

  try {
    const saved = await writePostgresWorkspace(auth.accountId, draft);
    if (!saved) return failure(409, "Your tracker changed in another tab or device. Reload before saving.");
    await syncLeaderboardName(auth.accountId, draft.applications);
    return json({ revision: draft.revision + 1 });
  } catch { return failure(503, "The database could not save your changes."); }
}
