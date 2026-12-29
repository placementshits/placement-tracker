import { createHash, randomBytes } from "node:crypto";
import { readPlacementEmail, type PlacementEmail } from "./placement-email";

const providers = {
  google: {
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    scope: "https://www.googleapis.com/auth/gmail.readonly",
  },
  microsoft: {
    authorize: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    token: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    scope: "https://graph.microsoft.com/Mail.Read",
  },
};

type MailProvider = keyof typeof providers;

function credentials(provider: MailProvider) {
  const clientId = (provider === "google" ? process.env.INBOX_GOOGLE_CLIENT_ID : process.env.INBOX_MICROSOFT_CLIENT_ID)?.trim();
  const secret = (provider === "google" ? process.env.INBOX_GOOGLE_CLIENT_SECRET : process.env.INBOX_MICROSOFT_CLIENT_SECRET)?.trim();
  return clientId && secret ? { clientId, secret } : null;
}

export function configuredMailProviders() {
  return (["google", "microsoft"] as const).filter((provider) => credentials(provider));
}

type Pending = { provider: MailProvider; state: string; verifier: string; expires: number };
type Connection = { provider: MailProvider; token: string; expires: number; lastScan: number };
const pending = new Map<string, Pending>();
const connections = new Map<string, Connection>();
const callbackPath = "/api/placement-inbox";

function sweepExpired() {
  const now = Date.now();
  for (const [session, entry] of pending) if (entry.expires <= now) pending.delete(session);
  for (const [session, entry] of connections) if (entry.expires <= now) connections.delete(session);
}

export function beginConnection(session: string, provider: MailProvider, origin: string) {
  const config = credentials(provider);
  if (!config) return null;
  sweepExpired();
  if (pending.size >= 250 && !pending.has(session)) throw new MailError("Inbox connection is busy. Try again shortly.", 429);
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  pending.set(session, { provider, state, verifier, expires: Date.now() + 600_000 });
  const url = new URL(providers[provider].authorize);
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: origin + callbackPath,
    response_type: "code", scope: providers[provider].scope, state,
    code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    prompt: "select_account",
  }).toString();
  return url.href;
}

export async function finishConnection(session: string, state: string, code: string, origin: string) {
  sweepExpired();
  const flow = pending.get(session);
  if (!flow || flow.state !== state) return false;
  pending.delete(session);
  const config = credentials(flow.provider);
  if (!config || !code || (connections.size >= 250 && !connections.has(session))) return false;
  const reply = await fetch(providers[flow.provider].token, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000),
    body: new URLSearchParams({
      grant_type: "authorization_code", client_id: config.clientId, client_secret: config.secret,
      redirect_uri: origin + callbackPath, code, code_verifier: flow.verifier,
    }),
  });
  if (!reply.ok) return false;
  const data = await reply.json();
  const seconds = Number(data.expires_in);
  if (typeof data.access_token !== "string" || !data.access_token || !Number.isFinite(seconds) || seconds <= 0) return false;
  connections.set(session, {
    provider: flow.provider, token: data.access_token, expires: Date.now() + Math.min(seconds, 3600) * 1000, lastScan: 0,
  });
  return true;
}

export function connectedProvider(session: string) {
  sweepExpired();
  return connections.get(session)?.provider ?? null;
}

export function disconnectMail(session: string) {
  pending.delete(session);
  connections.delete(session);
}

export class MailError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function mailJson(url: string, token: string, prefer?: string) {
  const result = await fetch(url, {
    headers: { Authorization: "Bearer " + token, ...(prefer && { Prefer: prefer }) },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
  });
  if (result.status === 401) throw new MailError("The mail connection expired. Connect your college email again.", 401);
  if (result.status === 403) throw new MailError("The mailbox did not grant reading access. Check your college’s consent settings.", 403);
  if (result.status === 429) throw new MailError("The mail provider asked us to slow down. Try again in a minute.", 429);
  if (!result.ok) throw new MailError("The mail provider could not return messages right now.", 502);
  return result.json();
}

type SourceMail = { id: string; subject: string; sender: string; body: string };
type GmailPart = {
  mimeType?: string; filename?: string; body?: { data?: string }; parts?: GmailPart[];
  headers?: { name: string; value: string }[];
};
function messageParts(part: GmailPart | undefined, mime: string, depth = 0): string {
  if (!part || depth > 6 || part.filename) return "";
  if (part.mimeType === mime && typeof part.body?.data === "string") {
    return Buffer.from(part.body.data.slice(0, 64_000), "base64url").toString("utf8");
  }
  return (part.parts ?? []).slice(0, 12).map((entry) => messageParts(entry, mime, depth + 1)).filter(Boolean).join("\n").slice(0, 24000);
}

function plainHtml(html: string) {
  return html.slice(0, 24000).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<a\b[^>]*\bhref=["'](https:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, "$2 $1")
    .replace(/<br\b[^>]*>|<\/(?:div|p|li|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&");
}

async function googleMessages(token: string): Promise<SourceMail[]> {
  const base = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
  const query = new URLSearchParams({
    labelIds: "INBOX", maxResults: "12",
    q: 'newer_than:21d {subject:placement subject:hiring subject:recruitment subject:internship subject:"campus drive" subject:registration}',
    fields: "messages(id)",
  });
  const list = await mailJson(base + "?" + query, token);
  const messages: { id: string }[] = Array.isArray(list.messages) ? list.messages.slice(0, 12) : [];
  const results: SourceMail[] = [];
  for (let index = 0; index < messages.length; index += 4) {
    results.push(...await Promise.all(messages.slice(index, index + 4).map(async ({ id }) => {
      const message = await mailJson(base + "/" + encodeURIComponent(id) + "?format=full&fields=id,snippet,payload", token);
      const payload: GmailPart | undefined = message.payload;
      const header = (name: string) => payload?.headers?.find((line) => line.name.toLowerCase() === name)?.value ?? "";
      return {
        id, subject: header("subject"), sender: header("from"),
        body: messageParts(payload, "text/plain") || plainHtml(messageParts(payload, "text/html")) || (typeof message.snippet === "string" ? message.snippet : ""),
      };
    })));
  }
  return results;
}

async function microsoftMessages(token: string): Promise<SourceMail[]> {
  const query = new URLSearchParams({ $top: "35", $select: "id,subject,from,body", $orderby: "receivedDateTime desc" });
  const result = await mailJson("https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages?" + query, token,
    'outlook.body-content-type="text", IdType="ImmutableId"');
  if (!Array.isArray(result.value)) return [];
  const messages: { id?: string; subject?: string; from?: { emailAddress?: { address?: string } }; body?: { content?: string; contentType?: string } }[] = result.value;
  return messages.slice(0, 35).map((item) => ({
    id: String(item.id ?? ""), subject: String(item.subject ?? ""), sender: String(item.from?.emailAddress?.address ?? ""),
    body: item.body?.contentType === "html" ? plainHtml(String(item.body.content ?? "")) : String(item.body?.content ?? ""),
  }));
}

export async function scanMail(session: string): Promise<PlacementEmail[] | null> {
  sweepExpired();
  const connection = connections.get(session);
  if (!connection) return null;
  const now = Date.now();
  if (now - connection.lastScan < 15_000) throw new MailError("An inbox scan just ran. Try again in a few seconds.", 429);
  connection.lastScan = now;
  try {
    const messages = await (connection.provider === "google" ? googleMessages : microsoftMessages)(connection.token);
    return messages.flatMap(({ id, subject, sender, body }) => {
      if (!id || !/\b(?:placement|hiring|recruitment|internship|campus drive|job opening|recruiting|opportunity|registration)\b/i.test(subject + "\n" + body.slice(0, 3500))) return [];
      const notice = readPlacementEmail(subject, body);
      if (!notice.company && !notice.role) return [];
      const hash = createHash("sha256").update(connection.provider + ":" + id).digest("hex");
      return [{ ...notice, id: "mail:" + hash, subject: subject.slice(0, 200), sender: sender.slice(0, 200) }];
    });
  } catch (error) {
    if (error instanceof MailError && error.status === 401 && connections.get(session) === connection) {
      connections.delete(session);
    }
    throw error;
  }
}
