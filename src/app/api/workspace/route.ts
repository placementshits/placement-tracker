import { NextResponse } from "next/server";
import { workspaceSchema } from "@/lib/workspace-schema";
import { workspaceAccountId } from "@/lib/account-access";
import { readLocalWorkspace, writeLocalWorkspace } from "@/lib/local-database";
import { sqliteTrackingEnabled, trackerOrigin } from "@/lib/storage-mode";

const limit = 2 * 1024 * 1024;
const headers = { "Cache-Control": "private, no-store" };

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers });
}

function failure(status: number, error: string) {
  return json({ error }, status);
}

async function access(request: Request) {
  if (!sqliteTrackingEnabled()) return failure(503, "Application storage is paused for this sign-in demo.");
  const origin = trackerOrigin();
  if (!origin) return failure(503, "Tracker storage is not configured.");
  const accountId = await workspaceAccountId();
  if (!accountId) return failure(401, "Sign in again to access your tracker.");
  if (request.headers.get("x-workspace-account") !== accountId) return failure(403, "The signed-in account changed. Reload before continuing.");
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
    const checked = workspaceSchema.safeParse(readLocalWorkspace(auth.accountId));
    return checked.success ? json(checked.data) : failure(500, "Your saved tracker data could not be read.");
  } catch { return failure(503, "The local database could not be read."); }
}

export async function PUT(request: Request) {
  const auth = await access(request);
  if (auth instanceof Response) return auth;
  if (request.headers.get("origin") !== auth.origin) return failure(403, "The save request must come from this site.");
  const draft = await workspacePayload(request);
  if (draft instanceof Response) return draft;

  try {
    if (!writeLocalWorkspace(auth.accountId, draft)) return failure(409, "Your tracker changed in another tab or device. Reload before saving.");
    return json({ revision: draft.revision + 1 });
  } catch { return failure(503, "The local database could not save your changes."); }
}
