import type { Application } from "@/features/applications/models";
import { dateKey } from "@/lib/dates";
import { addApplicationsToWorkspace, loadWorkspace } from "@/lib/workspace-storage";
import { canAutoImportPlacementEmail, placementEmailApplication, type MailProvider, type PlacementEmail } from "./placement-email";
import { reportInboxImport } from "./inbox-activity";

export async function inboxRequest<T>(action: string, provider?: MailProvider, signal?: AbortSignal): Promise<T> {
  const params = new URLSearchParams({ action, ...(provider && { provider }) });
  const response = await fetch("/api/placement-inbox?" + params, { method: "POST", cache: "no-store", signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "The inbox request failed.");
  return data;
}

export { placementEmailApplication } from "./placement-email";

export function importedPlacementNotices(applications: Application[]) {
  return applications.filter(({ mailImportedAt }) => mailImportedAt)
    .sort((left, right) => (right.mailImportedAt ?? "").localeCompare(left.mailImportedAt ?? ""));
}

export function todayPlacementImports(applications: Application[], today = dateKey()) {
  return importedPlacementNotices(applications).filter(({ mailImportedAt }) =>
    dateKey(0, new Date(mailImportedAt ?? "")) === today);
}

function dismissedKey(accountId: string) {
  return "campustrack.placement-inbox.dismissed." + accountId;
}

function dismissedImports(accountId: string): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(dismissedKey(accountId)) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch { return []; }
}

export function dismissMailImport(accountId: string, id: string) {
  try {
    const ids = new Set([...dismissedImports(accountId), id]);
    localStorage.setItem(dismissedKey(accountId), JSON.stringify([...ids].slice(-500)));
  } catch { /* The tracker remains usable if the browser disallows local storage. */ }
}

export async function syncPlacementMailbox(accountId: string, signal?: AbortSignal) {
  const { notices, warnings = [], added } = await inboxRequest<{
    notices: PlacementEmail[]; warnings?: string[]; added?: Application[];
  }>("scan", undefined, signal);
  if (added) {
    if (added.length) reportInboxImport(accountId);
    const { applications } = await loadWorkspace(accountId, signal);
    return { added, applications, incomplete: notices, warnings };
  }
  const dismissed = new Set(dismissedImports(accountId));
  const candidates = notices.filter(({ id }) => !dismissed.has(id));
  const importedAt = new Date().toISOString();
  const result = await addApplicationsToWorkspace(accountId, candidates.filter(canAutoImportPlacementEmail)
    .map((notice) => placementEmailApplication(notice, importedAt)), signal);
  if (result.added.length) reportInboxImport(accountId);
  return { ...result, incomplete: candidates.filter((notice) => !canAutoImportPlacementEmail(notice)), warnings };
}

export function notifyMailImports(count: number) {
  if (!count || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try { new Notification("PlacementGo placement inbox", { body: count === 1 ? "1 new hiring notice" : count + " new hiring notices" }); }
  catch { /* The in-app feed is available even if the browser blocks desktop alerts. */ }
}
