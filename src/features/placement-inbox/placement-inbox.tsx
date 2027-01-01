"use client";

import Link from "next/link";
import { SignInButton } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Application } from "@/features/applications/models";
import { formatDate } from "@/lib/dates";
import { showToast } from "@/lib/toast";
import { addApplicationToWorkspace, loadWorkspace } from "@/lib/workspace-storage";
import { providerLabels, readPlacementEmail, safePlacementFormUrl, type MailProvider, type PlacementEmail } from "./placement-email";
import {
  importedPlacementNotices, inboxRequest, notifyMailImports, placementEmailApplication,
  syncPlacementMailbox, todayPlacementImports,
} from "./mail-import";
import styles from "./placement-inbox.module.css";
import { inboxPollInterval, markInboxSeen, reportInboxImport } from "./inbox-activity";
import { InboxIcon } from "./inbox-nav";

export function PlacementInbox({ accountId, available, canSignIn, callback, nango = false }: {
  accountId: string | null;
  available: readonly MailProvider[];
  canSignIn: boolean;
  callback?: string;
  nango?: boolean;
}) {
  const [connected, setConnected] = useState<MailProvider[]>([]);
  const provider = connected[0] ?? null;
  const [mailText, setMailText] = useState("");
  const [notices, setNotices] = useState<PlacementEmail[]>([]);
  const [imports, setImports] = useState<Application[]>([]);
  const [saved, setSaved] = useState(new Set<string>());
  const [saving, setSaving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [connecting, setConnecting] = useState<MailProvider | null>(null);
  const [notifications, setNotifications] = useState(false);
  const [supportsNotifications, setSupportsNotifications] = useState(false);
  const seen = useRef(new Set<string>());
  const scanning = useRef(false);
  const lastScan = useRef(0);
  const manualImport = useRef<HTMLDetailsElement>(null);
  const connectHeading = useRef<HTMLHeadingElement>(null);
  const toast = useRef<HTMLDivElement>(null);
  const outlookReady = available.length > 0;

  const notify = useCallback((message: string) => {
    if (toast.current) showToast(toast.current, message);
  }, []);

  useEffect(() => {
    if (callback === "admin-approval") notify("Outlook needs college IT approval.");
    else if (callback === "unavailable") notify("Couldn’t connect Outlook.");
    else if (callback === "connected") notify("Outlook connected.");
  }, [callback, notify]);

  useEffect(() => {
    function openManualImport() {
      if (window.location.hash === "#paste-inbox" && manualImport.current) manualImport.current.open = true;
    }
    openManualImport();
    if (window.location.hash === "#connect-inbox") connectHeading.current?.focus({ preventScroll: true });
    window.addEventListener("hashchange", openManualImport);
    return () => window.removeEventListener("hashchange", openManualImport);
  }, []);

  const addNotices = useCallback((items: PlacementEmail[]) => {
    const newItems = items.filter((item) => {
      if (seen.current.has(item.id)) return false;
      seen.current.add(item.id);
      return true;
    });
    setNotices((current) => [...newItems, ...current]);
    return newItems.length;
  }, []);

  const refreshConnections = useCallback(async (signal?: AbortSignal) => {
    const data = await inboxRequest<{ provider: MailProvider | null; providers?: MailProvider[] }>("status", undefined, signal);
    const providers = data.providers ?? (data.provider ? [data.provider] : []);
    if (signal?.aborted) return;
    setConnected(providers);
  }, []);

  const scan = useCallback(async (automatic = false) => {
    if (!accountId || scanning.current || (automatic && (document.hidden || Date.now() - lastScan.current < inboxPollInterval - 1000))) return;
    scanning.current = true;
    lastScan.current = Date.now();
    setBusy(true);
    try {
      const { added, applications, incomplete, warnings } = await syncPlacementMailbox(accountId);
      const count = added.length;
      const toReview = addNotices(incomplete);
      setImports(importedPlacementNotices(applications));
      setSaved(new Set(applications.map(({ id }) => id)));
      if (count || toReview || warnings.length || !automatic) {
        const parts = [...warnings];
        if (count) parts.push(count === 1 ? "1 new notice" : count + " new notices");
        if (toReview) parts.push(toReview + " to review");
        notify(parts.join(" · ") || "No new notices");
      }
      notifyMailImports(count);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Couldn’t scan inbox.");
      if (automatic) {
        try { await refreshConnections(); }
        catch { setConnected([]); }
      }
    } finally {
      scanning.current = false;
      setBusy(false);
    }
  }, [accountId, addNotices, notify, refreshConnections]);

  useEffect(() => {
    const supported = typeof Notification !== "undefined";
    setSupportsNotifications(supported);
    setNotifications(supported && Notification.permission === "granted");
    if (!accountId) return;
    const abort = new AbortController();
    void refreshConnections(abort.signal).catch(() => {});
    if (nango) void inboxRequest<{ notices: PlacementEmail[] }>("reviews", undefined, abort.signal)
      .then(({ notices }) => { if (!abort.signal.aborted) addNotices(notices); }).catch(() => {});
    void loadWorkspace(accountId, abort.signal).then(({ applications }) => {
      if (abort.signal.aborted) return;
      setSaved((ids) => new Set([...ids, ...applications.map(({ id }) => id)]));
      setImports(importedPlacementNotices(applications));
    }).catch(() => {});
    return () => abort.abort();
  }, [accountId, addNotices, nango, refreshConnections]);

  useEffect(() => {
    if (!provider) return;
    void scan(true);
    const refresh = () => void scan(true);
    const timer = window.setInterval(refresh, inboxPollInterval);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [provider, connected.length, scan]);

  useEffect(() => {
    if (!accountId) return;
    const acknowledge = () => {
      if (!document.hidden) markInboxSeen(accountId, imports);
    };
    acknowledge();
    document.addEventListener("visibilitychange", acknowledge);
    return () => document.removeEventListener("visibilitychange", acknowledge);
  }, [accountId, imports]);

  async function updateConnection(action: "connect" | "disconnect", mailProvider?: MailProvider) {
    setBusy(true);
    const label = mailProvider ? providerLabels[mailProvider] : "mailbox";
    if (action === "connect" && mailProvider) setConnecting(mailProvider);
    try {
      if (action === "connect" && nango) {
        const [{ default: Nango }, { sessionToken }] = await Promise.all([
          import("@nangohq/frontend"), inboxRequest<{ sessionToken: string }>(action, mailProvider),
        ]);
        let connectedSuccessfully = false;
        const modal = new Nango().openConnectUI({
          sessionToken,
          onEvent(event) {
            if (event.type === "connect") {
              connectedSuccessfully = true;
              modal.close();
              void refreshConnections().then(() => notify(label + " connected"))
                .catch(() => notify("Refresh to see your connection."));
            } else if (event.type === "error" && !connectedSuccessfully) {
              notify("Couldn’t connect " + label + ".");
            }
          },
        });
      } else if (action === "connect") {
        const { url } = await inboxRequest<{ url: string }>(action, mailProvider);
        window.location.assign(url);
      } else {
        await inboxRequest(action, mailProvider);
        await refreshConnections();
        notify(label + " disconnected");
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Couldn’t update connection.");
    } finally {
      setBusy(false);
      setConnecting(null);
    }
  }

  async function extract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = mailText.trim();
    if (!text) { notify("Paste an email first."); return; }
    const subject = text.match(/^subject:\s*([^\r\n]+)/im)?.[1] ?? "";
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    const id = "paste:" + Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const count = addNotices([{ ...readPlacementEmail(subject, text), id, subject }]);
    notify(count ? "Ready for review" : "Already in review");
  }

  function edit(id: string, field: "company" | "role" | "deadline" | "placementFormUrl", value: string) {
    setNotices((entries) => entries.map((entry) => entry.id === id ? { ...entry, [field]: value } : entry));
  }

  async function save(event: FormEvent<HTMLFormElement>, notice: PlacementEmail) {
    event.preventDefault();
    if (!accountId || saving || saved.has(notice.id)) return;
    setSaving(notice.id);
    const formUrl = safePlacementFormUrl(notice.placementFormUrl);
    try {
      if (!notice.company.trim() || !notice.role.trim()) throw new Error("Enter the company and role before saving.");
      if (notice.placementFormUrl.trim() && !formUrl) throw new Error("Use a valid HTTPS application form link.");
      const application = placementEmailApplication(notice);
      await addApplicationToWorkspace(accountId, application);
      reportInboxImport(accountId);
      setImports((current) => importedPlacementNotices([application, ...current.filter(({ id }) => id !== application.id)]));
      setSaved((ids) => new Set([...ids, notice.id]));
      notify("Saved");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Couldn’t save notice.");
    } finally {
      setSaving(null);
    }
  }

  const visibleNotices = notices.filter(({ id }) => !saved.has(id));
  const todayCount = todayPlacementImports(imports).length;
  const pendingCount = visibleNotices.length;

  function connectButton(mailProvider: MailProvider, label: string, className: string) {
    if (connected.includes(mailProvider)) {
      return <button type="button" className="secondary" disabled={busy}
        onClick={() => void updateConnection("disconnect", mailProvider)}>Disconnect {providerLabels[mailProvider]}</button>;
    }
    const ready = available.includes(mailProvider);
    if (ready && !accountId && canSignIn) {
      return <SignInButton mode="modal" forceRedirectUrl="/placement-inbox" signUpForceRedirectUrl="/placement-inbox">
        <button type="button" className={className}>{label}</button>
      </SignInButton>;
    }
    return <button type="button" className={className} disabled={!ready || !accountId || busy}
      onClick={() => void updateConnection("connect", mailProvider)}>{connecting === mailProvider ? "Opening sign-in…" : label}</button>;
  }

  return <main className={styles.page}>
    <section className={styles.hero} aria-labelledby="connect-inbox">
      <div>
        <h1 id="connect-inbox" ref={connectHeading} tabIndex={-1}><InboxIcon className={styles.headingIcon} /> Placement Inbox</h1>
        <div className={styles.actions}>
          {provider && <button type="button" className={styles.heroButton} disabled={busy}
            onClick={() => void scan()}>{busy ? "Checking inbox…" : "Check for new notices"}</button>}
          {nango ? <>
            {connectButton("nango-gmail", "Connect Gmail", provider ? "secondary" : styles.heroButton)}
            {connectButton("nango-outlook", "Connect Outlook", provider ? "secondary" : styles.heroButton)}
          </> : !provider && <>
              {connectButton("microsoft", "Connect College Outlook", styles.heroButton)}
              {connectButton("google", "Connect Gmail", styles.heroButton)}
            </>}
        </div>
        {!outlookReady && !provider && <a className={styles.manualLink} href="#paste-inbox">Paste a placement email</a>}
      </div>
      <div className={styles.preview}>
        <h2>{todayCount === 1 ? "1 hiring alert today" : todayCount + " hiring alerts today"}</h2>
        {accountId && <Link href="/dashboard" className={styles.previewButton}>View placement tracker <span aria-hidden="true">→</span></Link>}
      </div>
    </section>

    <div className={styles.options}>
      <details className={styles.option}>
        <summary>{provider ? "Inbox settings" : "Other inbox options"}</summary>
        <div className={styles.optionBody}>
          {provider ? <>
            <div className={styles.actions}>
              {supportsNotifications && !notifications && <button type="button" className="secondary" onClick={async () => {
                const permission = await Notification.requestPermission();
                setNotifications(permission === "granted");
                notify(permission === "granted" ? "Desktop alerts on" : "Desktop alerts unavailable");
              }}>Turn on desktop alerts</button>}
              {notifications && <span>Desktop alerts are on</span>}
              {!nango && <button type="button" className="secondary" disabled={busy} onClick={() => void updateConnection("disconnect")}>Disconnect mailbox</button>}
            </div>
          </> : <>
            <Link className="secondary" href="/apply">Add application manually</Link>
          </>}
        </div>
      </details>
      <details ref={manualImport} id="paste-inbox" className={styles.option}>
        <summary>Paste an email</summary>
        <div className={styles.optionBody}>
          <form onSubmit={extract}>
            <label>Placement email<textarea rows={5} value={mailText} maxLength={12000} onChange={(event) => setMailText(event.target.value)}
              placeholder="Paste the subject and body from any mailbox" required /></label>
            <div className={styles.actions}><button className="primary" type="submit">Find hiring details</button></div>
          </form>
        </div>
      </details>
    </div>

    <section className={styles.feed} aria-labelledby="reviews">
      <h2 className={styles.reviewTitle} id="reviews">Hiring alerts
        {pendingCount > 0 && <span>{pendingCount} to review</span>}
      </h2>
      {!visibleNotices.length && !imports.length && <div className={styles.empty}>
        <h3>{provider ? "No hiring alerts yet" : "Your inbox isn’t connected yet"}</h3>
      </div>}
      {imports.slice(0, 20).map((entry) => <article key={entry.id} className={styles.panel}>
        <div className={styles.cardTitle}>
          <div><h3>{entry.company}</h3><p>{entry.role}</p></div>
          <span className="badge warn">{entry.status || "Saved"}</span>
        </div>
        <dl className={styles.noticeFacts}>
          <div><dt>Deadline</dt><dd>{entry.deadline ? formatDate(entry.deadline) : "Check the notice"}</dd></div>
          <div><dt>Next step</dt><dd>{entry.actionDone ? "Completed" : entry.nextAction || "Review application"}</dd></div>
        </dl>
        {entry.noticeEligibility && <p>{entry.noticeEligibility}</p>}
        {entry.noticeProcess && <p>{entry.noticeProcess}</p>}
      </article>)}
      {visibleNotices.map((notice) => {
        const requiresForm = notice.formRequired || Boolean(notice.placementFormUrl);
        return <form key={notice.id} className={styles.panel} noValidate onSubmit={(event) => save(event, notice)}>
          <div className={styles.cardTitle}>
            <div>
              <p className={styles.noticeSource}>{notice.sender ? "From " + notice.sender : notice.subject || "Imported email"}</p>
              <h3>{notice.company || "Unknown company"}</h3>
              {notice.role && <p>{notice.role}</p>}
            </div>
            <span className="badge warn">Review needed</span>
          </div>
          <dl className={styles.noticeFacts}>
            <div><dt>Deadline</dt><dd>{notice.deadline ? formatDate(notice.deadline) : "Check the notice"}</dd></div>
            <div><dt>Next step</dt><dd>{requiresForm
              ? notice.placementFormUrl ? "Fill application form" : "Confirm the form link"
              : "Review and apply"}</dd></div>
          </dl>
          {notice.noticeEligibility && <p>{notice.noticeEligibility}</p>}
          {notice.noticeProcess && <p>{notice.noticeProcess}</p>}
          {notice.rounds.length > 0 && <ul>{notice.rounds.map(({ name, date }) => <li key={name}>{name} {date && formatDate(date)}</li>)}</ul>}
            <details className={styles.editDetails}>
              <summary>Edit extracted details</summary>
              <div className="field-grid">
                <label>Company<input value={notice.company} maxLength={100} onChange={(event) => edit(notice.id, "company", event.target.value)} required /></label>
                <label>Role<input value={notice.role} maxLength={120} onChange={(event) => edit(notice.id, "role", event.target.value)} required /></label>
                <label>Deadline<input type="date" value={notice.deadline} onChange={(event) => edit(notice.id, "deadline", event.target.value)} /></label>
                <label>Application form link<input type="url" maxLength={1200} value={notice.placementFormUrl}
                  onChange={(event) => edit(notice.id, "placementFormUrl", event.target.value)} /></label>
              </div>
            </details>
            <div className={styles.actions}>
              <button className="primary" type="submit" disabled={!accountId || Boolean(saving) || !notice.company.trim() || !notice.role.trim()}>
                {saving === notice.id ? "Saving…" : "Save"}
              </button>
            </div>
        </form>;
      })}
    </section>
    <div ref={toast} className="app-toast" role="status" />
  </main>;
}
