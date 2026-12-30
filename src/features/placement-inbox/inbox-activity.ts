import type { Application } from "@/features/applications/models";

export const inboxPollInterval = 30_000;
const inboxChangedEvent = "placementgo:inbox-changed";

function activityKey(accountId: string) {
  return "placementgo.inbox.activity." + accountId;
}

function seenKey(accountId: string) {
  return "placementgo.inbox.seen." + accountId;
}

function importedAt(application: Application) {
  return Date.parse(application.mailImportedAt ?? "") || 0;
}

function lastSeen(accountId: string) {
  try { return Number(localStorage.getItem(seenKey(accountId))) || 0; }
  catch { return 0; }
}

export function unseenImportCount(accountId: string, applications: Application[]) {
  const seen = lastSeen(accountId);
  return applications.filter(application => importedAt(application) > seen).length;
}

export function markInboxSeen(accountId: string, applications: Application[]) {
  const seen = lastSeen(accountId);
  const latest = applications.reduce((date, application) => Math.max(date, importedAt(application)), seen);
  if (latest === seen) return;
  try { localStorage.setItem(seenKey(accountId), String(latest)); }
  catch { return; }
  window.dispatchEvent(new CustomEvent(inboxChangedEvent, { detail: { accountId, importsChanged: false } }));
}

export function reportInboxImport(accountId: string) {
  try { localStorage.setItem(activityKey(accountId), crypto.randomUUID()); }
  catch { /* The current tab can still refresh. */ }
  window.dispatchEvent(new CustomEvent(inboxChangedEvent, { detail: { accountId, importsChanged: true } }));
}

export function watchInboxActivity(accountId: string, update: (importsChanged: boolean) => void) {
  function onChange(event: Event) {
    const { detail } = event as CustomEvent<{ accountId: string; importsChanged: boolean }>;
    if (detail?.accountId === accountId) update(detail.importsChanged);
  }
  function onStorage(event: StorageEvent) {
    if (event.key === activityKey(accountId)) update(true);
    if (event.key === seenKey(accountId)) update(false);
  }
  window.addEventListener(inboxChangedEvent, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(inboxChangedEvent, onChange);
    window.removeEventListener("storage", onStorage);
  };
}
