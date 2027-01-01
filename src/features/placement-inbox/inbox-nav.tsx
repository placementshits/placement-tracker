import Link from "next/link";
import { useEffect, useState, type MouseEventHandler } from "react";
import { loadWorkspace } from "@/lib/workspace-storage";
import { inboxPollInterval, unseenImportCount, watchInboxActivity } from "./inbox-activity";

export function useInboxCount(accountId: string | null) {
  const [badge, setBadge] = useState<{ accountId: string; count: number } | null>(null);

  useEffect(() => {
    if (!accountId) return;
    const user = accountId;
    let request: AbortController | undefined;
    function refresh() {
      if (document.hidden) return;
      request?.abort();
      const current = new AbortController();
      request = current;
      void loadWorkspace(user, current.signal).then(({ applications, inboxReviewCount = 0 }) => {
        if (!current.signal.aborted) setBadge({ accountId: user, count: unseenImportCount(user, applications) + inboxReviewCount });
      }).catch(() => {});
    }

    refresh();
    const unsubscribe = watchInboxActivity(user, refresh);
    const timer = window.setInterval(refresh, inboxPollInterval);
    window.addEventListener("focus", refresh);
    return () => {
      request?.abort();
      unsubscribe();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [accountId]);

  return badge && badge.accountId === accountId ? badge.count : 0;
}

export function InboxIcon({ className }: { className?: string }) {
  return <svg className={className} width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m4 7 8 6 8-6" />
  </svg>;
}

export function InboxNavLink({ count, onClick, compact, introTarget, current }: {
  count: number;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  compact?: boolean;
  introTarget?: boolean;
  current?: boolean;
}) {
  return <Link href="/placement-inbox" className="inbox-nav-link" onClick={onClick}
    aria-current={current ? "page" : undefined}
    aria-label={count ? `Placement Inbox, ${count} ${count === 1 ? "notice" : "notices"} to check` : "Placement Inbox"}>
    <span className="inbox-nav-icon" data-intro-to={introTarget ? "mail" : undefined}><InboxIcon />
      {count > 0 && <span className="inbox-nav-badge" aria-hidden="true">{count > 99 ? "99+" : count}</span>}
    </span>
    {!compact && <span>Placement Inbox</span>}
  </Link>;
}
