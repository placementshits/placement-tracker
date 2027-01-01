import { nangoInboxReady } from "@/lib/nango-inbox";
import { syncDueInboxes } from "@/lib/placement-inbox-sync";
import { inboxStorageReady } from "@/lib/postgres-workspace";

export const maxDuration = 180;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const headers = { "Cache-Control": "no-store" };
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  if (!nangoInboxReady()) {
    return Response.json({ error: "Inbox sync requires Nango and PostgreSQL." }, { status: 503, headers });
  }
  try {
    if (!(await inboxStorageReady())) return Response.json({ error: "Inbox database migration required." }, { status: 503, headers });
    return Response.json(await syncDueInboxes(), { headers });
  } catch {
    return Response.json({ error: "Inbox sync failed." }, { status: 503, headers });
  }
}
