import { workspaceAccountId } from "@/lib/account-access";
import { readPostgresLeaderboard } from "@/lib/postgres-leaderboard";

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const accountId = await workspaceAccountId();
  if (!accountId) return reply({ error: "Sign in to see the application leaderboard." }, 401);
  if (request.headers.get("x-workspace-account") !== accountId) {
    return reply({ error: "Your account changed. Reload and try again." }, 403);
  }

  const search = new URL(request.url).searchParams;
  const page = Number(search.get("page") ?? "1");
  if (!Number.isSafeInteger(page) || page < 1 || page > 100_000) {
    return reply({ error: "Choose a valid leaderboard page." }, 400);
  }

  try {
    return reply(await readPostgresLeaderboard(accountId, page));
  } catch {
    return reply({ error: "Leaderboard data could not be loaded. Try again." }, 503);
  }
}
