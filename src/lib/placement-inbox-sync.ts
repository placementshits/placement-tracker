import { scanNangoInbox } from "./nango-inbox";
import { claimDueInboxes, finishInboxSync, importInboxNotices } from "./postgres-inbox";

export async function syncNangoMailbox(accountId: string) {
  const { notices, warnings, connected } = await scanNangoInbox(accountId);
  return { added: await importInboxNotices(accountId, notices), warnings, connected };
}

export async function syncDueInboxes() {
  const summary = { scanned: 0, imported: 0, failed: 0 };
  // Leave room for provider timeouts within the function's execution limit.
  const deadline = Date.now() + 110_000;
  while (Date.now() < deadline) {
    const due = await claimDueInboxes(4);
    if (!due.length) break;
    await Promise.all(due.map(async ({ accountId, lease }) => {
      let connected = true;
      let retry = true;
      try {
        const result = await syncNangoMailbox(accountId);
        connected = result.connected;
        retry = result.warnings.length > 0;
        summary.scanned++;
        summary.imported += result.added.length;
      } catch {
        // Keep the student queued after provider or database failures.
      }
      try { await finishInboxSync(accountId, lease, connected, retry); }
      catch { retry = true; } // A worker can reclaim the student after the lease expires.
      if (retry) summary.failed++;
    }));
  }
  return summary;
}
