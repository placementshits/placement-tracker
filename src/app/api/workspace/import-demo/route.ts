import { NextResponse } from "next/server";
import { workspaceAccountId } from "@/lib/account-access";
import { legacyDemoToImport, readLocalWorkspace, writeLocalWorkspace } from "@/lib/local-database";
import { sqliteTrackingEnabled, trackerOrigin } from "@/lib/storage-mode";
import { workspaceSchema } from "@/lib/workspace-schema";

export async function POST(request: Request) {
  if (!sqliteTrackingEnabled()) return new Response(null, { status: 404 });
  const origin = trackerOrigin();
  if (!origin || request.headers.get("origin") !== origin) return new Response(null, { status: 403 });
  const accountId = await workspaceAccountId();
  if (!accountId) return new Response(null, { status: 401 });

  try {
    const sample = legacyDemoToImport(accountId);
    if (sample) {
      const workspace = readLocalWorkspace(accountId);
      const next = workspaceSchema.safeParse({ ...workspace, applications: [...workspace.applications, sample] });
      if (!next.success || !writeLocalWorkspace(accountId, next.data)) return new Response("Reload your tracker and try again.", { status: 409 });
    }
    return NextResponse.redirect(new URL("/dashboard", origin), 303);
  } catch { return new Response("The saved demo could not be copied.", { status: 503 }); }
}
