import type { Application } from "@/features/applications/models";
import { dateKey } from "@/lib/dates";
import { addApplicationsToWorkspace, type WorkspaceStorage } from "@/lib/workspace-storage";
import { safePlacementFormUrl, type MailProvider, type PlacementEmail } from "./placement-email";

export async function inboxRequest<T>(action: string, provider?: MailProvider, signal?: AbortSignal): Promise<T> {
  const params = new URLSearchParams({ action, ...(provider && { provider }) });
  const response = await fetch("/api/placement-inbox?" + params, { method: "POST", cache: "no-store", signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "The inbox request failed.");
  return data;
}

export function placementEmailApplication(notice: PlacementEmail, importedAt = new Date().toISOString()): Application {
  const formUrl = safePlacementFormUrl(notice.placementFormUrl);
  const needsForm = notice.formRequired || Boolean(formUrl);
  return {
    id: notice.id, company: notice.company.trim(), role: notice.role.trim(),
    status: needsForm ? "Form filling" : "Saved", source: "Placement inbox",
    eligibility: "Check requirements", deadline: notice.deadline,
    noticeEligibility: notice.noticeEligibility, noticeProcess: notice.noticeProcess,
    placementFormUrl: formUrl, nextAction: needsForm ? "Fill application form" : "",
    actionDate: needsForm ? notice.deadline : "", rounds: notice.rounds, mailImportedAt: importedAt,
  };
}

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

export function rememberMailbox(accountId: string) {
  try { localStorage.setItem("campustrack.placement-inbox.connected." + accountId, "1"); }
  catch { /* The active provider still controls the preview. */ }
}

export function hasConnectedMailbox(accountId: string) {
  try { return localStorage.getItem("campustrack.placement-inbox.connected." + accountId) === "1"; }
  catch { return false; }
}

export async function syncPlacementMailbox(accountId: string, storage: WorkspaceStorage, signal?: AbortSignal) {
  const { notices, warnings = [] } = await inboxRequest<{ notices: PlacementEmail[]; warnings?: string[] }>("scan", undefined, signal);
  const dismissed = new Set(dismissedImports(accountId));
  const candidates = notices.filter(({ id }) => !dismissed.has(id));
  const ready = (notice: PlacementEmail) => Boolean(notice.company.trim() && notice.role.trim());
  const importedAt = new Date().toISOString();
  const result = await addApplicationsToWorkspace(accountId, candidates.filter(ready)
    .map((notice) => placementEmailApplication(notice, importedAt)), storage, signal);
  return { ...result, incomplete: candidates.filter((notice) => !ready(notice)), warnings };
}

export function notifyMailImports(count: number) {
  if (!count || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try { new Notification("PlacementGo placement inbox", { body: count === 1 ? "A new hiring notice was added to your tracker." : count + " new hiring notices were added to your tracker." }); }
  catch { /* The in-app feed is available even if the browser blocks desktop alerts. */ }
}
