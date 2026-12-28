import { workspaceIdentity } from "@/lib/account-access";
import { trackerOrigin } from "@/lib/storage-mode";
import { beginConnection, connectedProvider, disconnectMail, finishConnection, MailError, scanMail } from "@/features/placement-inbox/mail-provider";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers });
}

export async function GET(request: Request) {
  const origin = trackerOrigin();
  if (!origin) return reply({ error: "The site origin is not configured." }, 503);
  const identity = await workspaceIdentity();
  const params = new URL(request.url).searchParams;
  let connected = false;
  if (identity?.userId && identity.sessionId) {
    try {
      connected = await finishConnection(identity.sessionId, params.get("state") ?? "", params.get("code") ?? "", origin);
    } catch { /* No provider payload or token is returned to the browser. */ }
  }
  const path = connected ? "/placement-inbox?mail=connected" : "/placement-inbox?mail=unavailable";
  return new Response(null, { status: 303, headers: { ...headers, Location: origin + path } });
}

export async function POST(request: Request) {
  const origin = trackerOrigin();
  if (!origin || request.headers.get("origin") !== origin) return reply({ error: "Start from CampusTrack." }, 403);
  const identity = await workspaceIdentity();
  if (!identity?.userId || !identity.sessionId) return reply({ error: "Sign in to connect a college mailbox." }, 401);
  const session = identity.sessionId;
  const action = new URL(request.url).searchParams.get("action");

  try {
    if (action === "connect") {
      const provider = new URL(request.url).searchParams.get("provider");
      if (provider !== "google" && provider !== "microsoft") return reply({ error: "Choose a supported mail provider." }, 400);
      const url = beginConnection(session, provider, origin);
      return url ? reply({ url }) : reply({ error: "This provider has not been configured." }, 503);
    }
    if (action === "status") return reply({ provider: connectedProvider(session) });
    if (action === "disconnect") {
      disconnectMail(session);
      return reply({ provider: null });
    }
    if (action === "scan") {
      const notices = await scanMail(session);
      return notices ? reply({ notices }) : reply({ error: "Connect your college email first." }, 409);
    }
    return reply({ error: "Choose a valid inbox action." }, 400);
  } catch (error) {
    return error instanceof MailError ? reply({ error: error.message }, error.status)
      : reply({ error: "The inbox request could not be completed. Try again." }, 502);
  }
}
