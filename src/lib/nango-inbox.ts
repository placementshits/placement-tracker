import { createHash } from "node:crypto";
import { z } from "zod";
import { canAutoImportPlacementEmail, readPlacementEmail, type PlacementEmail } from "@/features/placement-inbox/placement-email";

const integrations = {
  "nango-gmail": { id: "campustrack-gmail-readonly", name: "Gmail", slug: "google-mail",
    scope: "https://www.googleapis.com/auth/gmail.readonly" },
  "nango-outlook": { id: "campustrack-outlook-readonly", name: "Outlook", slug: "outlook",
    scope: "Mail.Read,offline_access" },
} as const;
type Provider = keyof typeof integrations;
const nangoProviders = Object.keys(integrations) as Provider[];
const inboxTag = "campustrack-placement";
const keyPattern = /^[a-zA-Z0-9_-]{1,160}$/;
const hiring = /\b(?:placements?|campus drive|hiring|recruitment|internship|job opening|recruiting)\b/i;
const informationalEvent = /\b(?:workshop|webinar|orientation|newsletter|information session|training session)\b/i;
const connectionsSchema = z.object({ connections: z.array(z.object({
  connection_id: z.string().regex(keyPattern), provider: z.string(), provider_config_key: z.string(),
  tags: z.record(z.string(), z.string()).nullish(),
})).max(25) });
type Connection = z.infer<typeof connectionsSchema>["connections"][number];
type Mailbox = { provider: Provider; connection: Connection };
type ScanResult = { notices: PlacementEmail[]; warnings: string[]; connected: boolean };
type GmailPart = { mimeType?: string; filename?: string; headers?: { name: string; value: string }[];
  body?: { data?: string }; parts?: GmailPart[] };
type GraphMail = { id: string; subject?: string; bodyPreview?: string; internetMessageId?: string;
  from?: { emailAddress?: { address?: string } }; body?: { contentType?: string; content?: string } };

export class NangoInboxError extends Error {
  constructor(message: string, readonly status = 503) { super(message); }
}

export function usesNangoInbox() {
  return process.env.MAIL_INBOX_PROVIDER === "nango";
}

export function nangoInboxReady() {
  return usesNangoInbox() && Boolean(process.env.NANGO_API_KEY?.trim());
}

export function isNangoProvider(provider: string | null): provider is Provider {
  return provider === "nango-gmail" || provider === "nango-outlook";
}

async function requestNango<T>(path: string, options: { method?: string; body?: object; headers?: Record<string, string> } = {}) {
  const key = nangoInboxReady() && process.env.NANGO_API_KEY?.trim();
  if (!key) throw new NangoInboxError("Set up Nango to connect an email account.");
  let response: Response;
  try {
    response = await fetch("https://api.nango.dev" + path, {
      method: options.method ?? "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000),
      headers: { Authorization: "Bearer " + key, ...options.headers, ...(options.body && { "Content-Type": "application/json" }) },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch { throw new NangoInboxError("Nango could not be reached. Try again."); }
  if (!response.ok) throw new NangoInboxError("Nango could not complete the inbox request.", response.status === 429 ? 429 : 502);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

async function ownedMailboxes(user: string) {
  const query = new URLSearchParams({ "tags[end_user_id]": user, "tags[campustrack_inbox]": inboxTag, limit: "25" });
  const result = connectionsSchema.parse(await requestNango("/connections?" + query));
  return result.connections.flatMap((connection): Mailbox[] => {
    if (connection.tags?.end_user_id !== user || connection.tags.campustrack_inbox !== inboxTag) return [];
    const provider = nangoProviders.find((item) =>
      integrations[item].id === connection.provider_config_key && integrations[item].slug === connection.provider);
    return provider ? [{ provider, connection }] : [];
  });
}

export async function nangoInboxStatus(user: string) {
  const providers = nangoInboxReady() ? [...new Set((await ownedMailboxes(user)).map(({ provider }) => provider))] : [];
  return { provider: providers[0] ?? null, providers };
}

export async function connectNangoInbox(user: string, provider: Provider) {
  const integration = integrations[provider];
  const existing = (await ownedMailboxes(user)).find((item) => item.provider === provider);
  const configuration = {
    [integration.id]: { connection_config: { oauth_scopes_override: integration.scope } },
  };
  const { data } = await requestNango<{ data: { token: string } }>(
    existing ? "/connect/sessions/reconnect" : "/connect/sessions",
    { method: "POST", body: {
      tags: { end_user_id: user, campustrack_inbox: inboxTag },
      integrations_config_defaults: configuration,
      ...(existing ? { connection_id: existing.connection.connection_id, integration_id: integration.id }
        : { allowed_integrations: [integration.id] }),
    } },
  );
  if (!data?.token) throw new NangoInboxError("Nango did not return a connection session.");
  return { sessionToken: data.token };
}

export async function disconnectNangoInbox(user: string, provider: Provider) {
  const connections = (await ownedMailboxes(user)).filter((item) => item.provider === provider);
  const query = new URLSearchParams({ provider_config_key: integrations[provider].id });
  await Promise.all(connections.map(({ connection }) =>
    requestNango("/connections/" + encodeURIComponent(connection.connection_id) + "?" + query, { method: "DELETE" })));
  return nangoInboxStatus(user);
}

function proxy<T>({ connection }: Mailbox, path: string, headers: Record<string, string> = {}) {
  return requestNango<T>("/proxy" + path, { headers: {
    "Provider-Config-Key": connection.provider_config_key, "Connection-Id": connection.connection_id, ...headers,
  } });
}

function cleanHtml(value: string) {
  return value.slice(0, 50000).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<a\b[^>]*\bhref=["'](https:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, "$2 $1")
    .replace(/<br\b[^>]*>|<\/(?:div|p|li|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&");
}

function gmailText(part: GmailPart, format: "text/plain" | "text/html", depth = 0): string {
  if (depth > 8 || part.filename) return "";
  if (part.mimeType === format && typeof part.body?.data === "string") {
    return Buffer.from(part.body.data.slice(0, 72000), "base64url").toString("utf8");
  }
  for (const child of part.parts?.slice(0, 12) ?? []) {
    const text = gmailText(child, format, depth + 1);
    if (text) return text;
  }
  return "";
}

function toNotice(provider: Provider, id: string, subject: string, body: string, sender = "", internetId = "") {
  const originalId = internetId.trim().replace(/^<|>$/g, "");
  const identity = /^[^\s<>]{1,500}@[^\s<>]{1,500}$/.test(originalId) ? "message:" + originalId : provider + ":" + id;
  const heading = subject.replace(/^(?:(?:fw|fwd|re):\s*)+/i, "").trim();
  return {
    ...readPlacementEmail(heading, body), id: "mail:" + createHash("sha256").update(identity).digest("hex"),
    subject: subject.slice(0, 200), sender: sender.slice(0, 200),
  };
}

async function gmailNotices(mailbox: Mailbox) {
  const path = "/gmail/v1/users/me/messages";
  const query = new URLSearchParams({
    labelIds: "INBOX", maxResults: "12", q: 'newer_than:21d {placement "campus drive" hiring recruitment internship recruiting "job opening"}',
  });
  const { messages } = await proxy<{ messages?: { id: string }[] }>(mailbox, path + "?" + query);
  const ids = (messages ?? []).filter(({ id }) => keyPattern.test(id)).slice(0, 12);
  return Promise.all(ids.map(async ({ id }) => {
    const { payload } = await proxy<{ payload: GmailPart }>(mailbox, path + "/" + encodeURIComponent(id) + "?format=full");
    const header = (name: string) => payload.headers?.find((entry) => entry.name.toLowerCase() === name)?.value ?? "";
    const plain = gmailText(payload, "text/plain");
    const html = cleanHtml(gmailText(payload, "text/html"));
    // Keep inline form links that the plain-text alternative can omit.
    const body = plain && html ? plain + "\n" + html : plain || html;
    return toNotice(mailbox.provider, id, header("subject"), body, header("from"), header("message-id"));
  }));
}

async function outlookNotices(mailbox: Mailbox) {
  const path = "/v1.0/me/mailFolders/inbox/messages";
  const headers = { Prefer: 'outlook.body-content-type="text", IdType="ImmutableId"' };
  const query = new URLSearchParams({ $top: "35", $select: "id,subject,bodyPreview,from,internetMessageId", $orderby: "receivedDateTime desc" });
  const { value } = await proxy<{ value: GraphMail[] }>(mailbox, path + "?" + query, headers);
  const candidates = value.filter(({ id, subject, bodyPreview }) =>
    typeof id === "string" && id.length <= 500 && hiring.test((subject ?? "") + " " + (bodyPreview ?? ""))).slice(0, 8);
  return Promise.all(candidates.map(async ({ id, subject, from, internetMessageId }) => {
    const { body } = await proxy<GraphMail>(mailbox, path + "/" + encodeURIComponent(id) + "?$select=body", headers);
    const text = body?.contentType?.toLowerCase() === "html" ? cleanHtml(body.content ?? "") : body?.content ?? "";
    return toNotice(mailbox.provider, id, subject ?? "", text, from?.emailAddress?.address, internetMessageId);
  }));
}

const scans = new Map<string, Promise<ScanResult>>();

export function scanNangoInbox(user: string) {
  const inProgress = scans.get(user);
  if (inProgress) return inProgress;
  const scan = scanMailboxes(user).finally(() => scans.delete(user));
  scans.set(user, scan);
  return scan;
}

async function scanMailboxes(user: string): Promise<ScanResult> {
  const connections = await ownedMailboxes(user);
  const mailboxes = nangoProviders.flatMap((provider) => {
    const mailbox = connections.find((item) => item.provider === provider);
    return mailbox ? [mailbox] : [];
  });
  const results = await Promise.allSettled(mailboxes.map((mailbox) =>
    mailbox.provider === "nango-gmail" ? gmailNotices(mailbox) : outlookNotices(mailbox)));
  const notices = new Map<string, PlacementEmail>();
  const warnings: string[] = [];
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      warnings.push("Couldn’t scan " + integrations[mailboxes[index].provider].name + ". Reconnect it if the problem continues.");
      return;
    }
    for (const notice of result.value) {
      if (notice.company || notice.role || (hiring.test(notice.subject) && !informationalEvent.test(notice.subject))) {
        const current = notices.get(notice.id);
        if (!current || (!canAutoImportPlacementEmail(current) && canAutoImportPlacementEmail(notice))) {
          notices.set(notice.id, notice);
        }
      }
    }
  });
  return { notices: [...notices.values()], warnings, connected: mailboxes.length > 0 };
}
