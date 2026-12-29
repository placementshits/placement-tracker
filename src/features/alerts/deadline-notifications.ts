import type { ScheduledItem } from "./schedule";

function preferenceKey(accountId: string) {
  return "placementgo.deadline-notifications." + accountId;
}

export function deadlineNotificationsEnabled(accountId: string) {
  try { return localStorage.getItem(preferenceKey(accountId)) === "on"; }
  catch { return false; }
}

export function setDeadlineNotifications(accountId: string, enabled: boolean) {
  if (enabled) localStorage.setItem(preferenceKey(accountId), "on");
  else localStorage.removeItem(preferenceKey(accountId));
}

export async function notifyDueApplications(
  accountId: string, today: string, due: ScheduledItem[], signal: AbortSignal, openDue: () => void,
) {
  if (!due.length || typeof Notification === "undefined" || Notification.permission !== "granted"
    || !deadlineNotificationsEnabled(accountId) || signal.aborted) return;
  const key = preferenceKey(accountId) + ".last-notified";

  function notify() {
    if (signal.aborted || Notification.permission !== "granted" || !deadlineNotificationsEnabled(accountId)) return;
    const previous = JSON.parse(localStorage.getItem(key) ?? "null");
    const notified = new Set<string>(previous?.day === today && Array.isArray(previous.ids) ? previous.ids : []);
    const fresh = [...new Map(due.filter(({ entry }) => !notified.has(entry.id)).map((item) => [item.entry.id, item])).values()];
    if (!fresh.length) return;

    const [{ entry, title }] = fresh;
    const notification = new Notification("PlacementGo · Due today", {
      body: fresh.length === 1 ? entry.company + " · " + title : fresh.length + " applications need your attention today.",
      tag: key + "." + today + "." + entry.id,
    });
    notification.onclick = () => { if (!signal.aborted) openDue(); };
    for (const item of fresh) notified.add(item.entry.id);
    localStorage.setItem(key, JSON.stringify({ day: today, ids: [...notified] }));
  }

  try {
    if (navigator.locks) await navigator.locks.request(key, notify);
    else notify();
  } catch { /* In-app due alerts still work when desktop notifications are unavailable. */ }
}
