"use client";

import Link from "next/link";
import { SignInButton } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Application } from "@/features/applications/models";
import { dateKey, formatDate } from "@/lib/dates";
import { addApplicationToWorkspace, loadWorkspace, type WorkspaceStorage } from "@/lib/workspace-storage";
import { providerLabels, readPlacementEmail, safePlacementFormUrl, type MailProvider, type PlacementEmail } from "./placement-email";
import {
  hasConnectedMailbox, importedPlacementNotices, inboxRequest, notifyMailImports, placementEmailApplication,
  rememberMailbox, syncPlacementMailbox, todayPlacementImports,
} from "./mail-import";
import styles from "./placement-inbox.module.css";

export function PlacementInbox({ accountId, storage, available, canSignIn, callback, nango = false }: {
  accountId: string | null;
  storage: WorkspaceStorage;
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
  const [previouslyConnected, setPreviouslyConnected] = useState(callback === "connected");
  const [connectionChecked, setConnectionChecked] = useState(!accountId);
  const [saved, setSaved] = useState(new Set<string>());
  const [saving, setSaving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(callback === "admin-approval"
    ? "Ask your college IT administrator to approve CampusTrack’s read-only Outlook access. You can still add applications manually."
    : callback === "unavailable" ? "The Outlook connection did not complete. Try again or add an application manually."
    : callback === "connected" ? "Outlook connected. Checking for hiring notices." : "");
  const [notifications, setNotifications] = useState(false);
  const [supportsNotifications, setSupportsNotifications] = useState(false);
  const seen = useRef(new Set<string>());
  const scanning = useRef(false);
  const manualImport = useRef<HTMLDetailsElement>(null);
  const alertsHeading = useRef<HTMLHeadingElement>(null);
  const [showSample, setShowSample] = useState(false);
  const outlookReady = available.length > 0;

  useEffect(() => {
    function openManualImport() {
      if (window.location.hash === "#paste-inbox" && manualImport.current) manualImport.current.open = true;
    }
    openManualImport();
    window.addEventListener("hashchange", openManualImport);
    return () => window.removeEventListener("hashchange", openManualImport);
  }, []);

  useEffect(() => {
    if (showSample) alertsHeading.current?.focus();
  }, [showSample]);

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
    if (accountId && providers.length) {
      rememberMailbox(accountId);
      setPreviouslyConnected(true);
    }
  }, [accountId]);

  const scan = useCallback(async (automatic = false) => {
    if (!accountId || scanning.current) return;
    scanning.current = true;
    setBusy(true);
    try {
      const { added, applications, incomplete, warnings } = await syncPlacementMailbox(accountId, storage);
      const count = added.length;
      const toReview = addNotices(incomplete);
      setImports(importedPlacementNotices(applications));
      setSaved(new Set(applications.map(({ id }) => id)));
      if (count || toReview || warnings.length || !automatic) {
        const parts = [...warnings];
        if (count) parts.push(count === 1 ? "1 hiring notice added to your tracker." : count + " hiring notices added to your tracker.");
        if (toReview) parts.push(toReview === 1 ? "1 notice needs your review." : toReview + " notices need your review.");
        setMessage(parts.join(" ") || "No new placement notices found.");
      }
      notifyMailImports(count);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not scan your inbox.");
      if (automatic) {
        try { await refreshConnections(); }
        catch { setConnected([]); }
      }
    } finally {
      scanning.current = false;
      setBusy(false);
    }
  }, [accountId, addNotices, refreshConnections, storage]);

  useEffect(() => {
    const supported = typeof Notification !== "undefined";
    setSupportsNotifications(supported);
    setNotifications(supported && Notification.permission === "granted");
    if (!accountId) return;
    setPreviouslyConnected((previous) => previous || hasConnectedMailbox(accountId));
    const abort = new AbortController();
    void refreshConnections(abort.signal).catch(() => {}).finally(() => {
      if (!abort.signal.aborted) setConnectionChecked(true);
    });
    void loadWorkspace(accountId, abort.signal, storage).then(({ applications }) => {
      if (abort.signal.aborted) return;
      setSaved((ids) => new Set([...ids, ...applications.map(({ id }) => id)]));
      setImports(importedPlacementNotices(applications));
    }).catch(() => {});
    return () => abort.abort();
  }, [accountId, refreshConnections, storage]);

  useEffect(() => {
    if (!provider) return;
    void scan(true);
    const timer = window.setInterval(() => void scan(true), 120000);
    return () => window.clearInterval(timer);
  }, [provider, connected.length, scan]);

  async function updateConnection(action: "connect" | "disconnect", mailProvider?: MailProvider) {
    setBusy(true);
    setMessage("");
    try {
      if (action === "connect" && nango) {
        const [{ default: Nango }, { sessionToken }] = await Promise.all([
          import("@nangohq/frontend"), inboxRequest<{ sessionToken: string }>(action, mailProvider),
        ]);
        const modal = new Nango().openConnectUI({
          sessionToken,
          onEvent(event) {
            if (event.type === "connect") {
              modal.close();
              void refreshConnections().then(() => setMessage((mailProvider ? providerLabels[mailProvider] : "Email") + " connected."))
                .catch(() => setMessage("Mailbox connected. Reload to refresh the inbox."));
            } else if (event.type === "error") {
              setMessage("Email authorization did not finish. Try again or contact your college IT team if approval is required.");
            }
          },
        });
      } else if (action === "connect") {
        const { url } = await inboxRequest<{ url: string }>(action, mailProvider);
        window.location.assign(url);
      } else {
        await inboxRequest(action, mailProvider);
        await refreshConnections();
        setMessage((mailProvider ? providerLabels[mailProvider] : "Outlook") + " disconnected.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The mailbox could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  function previewSample() {
    const subject = "Campus hiring drive";
    const body = [
      "Company: Demo Acme Labs",
      "Role: Software Engineering Intern",
      "Application deadline: " + dateKey(),
      "Eligibility: Final-year CSE or IT students",
      "Hiring process: Online assessment, then technical interview",
      "Please complete the application form: https://example.com/placement-demo-form",
    ].join("\n");
    addNotices([{ ...readPlacementEmail(subject, body), id: "sample:campus-hiring", subject }]);
    if (showSample) alertsHeading.current?.focus();
    setShowSample(true);
    setMessage("");
  }

  async function extract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = mailText.trim();
    if (!text) { setMessage("Paste a placement email first."); return; }
    const subject = text.match(/^subject:\s*([^\r\n]+)/im)?.[1] ?? "";
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    const id = "paste:" + Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const count = addNotices([{ ...readPlacementEmail(subject, text), id, subject }]);
    setMessage(count ? "Hiring notice ready to review." : "This email is already in your review list.");
  }

  function edit(id: string, field: "company" | "role" | "deadline" | "placementFormUrl", value: string) {
    setNotices((entries) => entries.map((entry) => entry.id === id ? { ...entry, [field]: value } : entry));
  }

  async function save(event: FormEvent<HTMLFormElement>, notice: PlacementEmail) {
    event.preventDefault();
    if (!accountId || saving || saved.has(notice.id)) return;
    setSaving(notice.id);
    setMessage("");
    const formUrl = safePlacementFormUrl(notice.placementFormUrl);
    try {
      if (notice.placementFormUrl.trim() && !formUrl) throw new Error("Use a valid HTTPS application form link.");
      const application = placementEmailApplication(notice);
      await addApplicationToWorkspace(accountId, application, storage);
      setImports((current) => importedPlacementNotices([application, ...current.filter(({ id }) => id !== application.id)]));
      setSaved((ids) => new Set([...ids, notice.id]));
      setMessage(notice.company.trim() + " was saved to your dashboard.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save the placement notice.");
    } finally {
      setSaving(null);
    }
  }

  const displaySample = connectionChecked && !provider && !previouslyConnected;
  const visibleNotices = notices.filter(({ id }) => id === "sample:campus-hiring" ? displaySample : !saved.has(id));
  const todayCount = todayPlacementImports(imports).length;
  const pendingCount = notices.filter((notice) => notice.id !== "sample:campus-hiring" && !saved.has(notice.id)).length;
  const hasSavedNotice = imports.length > 0;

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
      onClick={() => void updateConnection("connect", mailProvider)}>{label}</button>;
  }

  return <main className={styles.page}>
    <section className={styles.hero} aria-labelledby="connect-inbox">
      <div>
        <h1 id="connect-inbox">Placement Inbox</h1>
        <p>Find college hiring emails, application forms, and deadlines in one place.</p>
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
        <p className={styles.heroHint}>{provider
          ? connected.map((entry) => providerLabels[entry]).join(" and ") + " connected · Checks for hiring notices while your inbox or dashboard is open."
          : nango ? (outlookReady ? "Connect Gmail, Outlook, or both. CampusTrack uses read-only access to find hiring notices."
            : "Gmail and Outlook setup is pending. You can paste a placement email to import it now.")
          : !outlookReady ? "Email setup is pending. You can preview an alert or add an application manually."
          : !accountId ? "Sign in to CampusTrack, then choose your email account."
          : "Read-only access. Hiring notices go straight to your tracker."}</p>
      </div>
      {displaySample ? <div className={styles.preview} aria-label="Example hiring alert">
        <div className={styles.previewTop}><span className={styles.previewIcon} aria-hidden="true">✉</span><span>Example hiring alert</span></div>
        <h2>Demo Acme Labs</h2>
        <p>Software Engineering Intern</p>
        <div className={styles.previewDetails}><span>Application form</span><strong>Due today</strong></div>
        <button type="button" className={styles.previewButton} onClick={previewSample}>Preview sample alert <span aria-hidden="true">→</span></button>
      </div> : <div className={styles.preview}>
        <h2>{todayCount === 1 ? "1 hiring alert today" : todayCount + " hiring alerts today"}</h2>
        <p>New imports appear in your dashboard and here.</p>
        {accountId && <Link href="/dashboard" className={styles.previewButton}>View placement tracker <span aria-hidden="true">→</span></Link>}
      </div>}
    </section>

    <div className={styles.options}>
      <details className={styles.option}>
        <summary>{provider ? "Inbox settings" : "Other inbox options"}</summary>
        <div className={styles.optionBody}>
          {provider ? <>
            <p>Browser alerts are optional. They appear while your inbox or dashboard is open.</p>
            <div className={styles.actions}>
              {supportsNotifications && !notifications && <button type="button" className="secondary" onClick={async () => {
                const permission = await Notification.requestPermission();
                setNotifications(permission === "granted");
                setMessage(permission === "granted" ? "Desktop alerts are on." : "Desktop alerts are unavailable. New notices still appear here.");
              }}>Turn on desktop alerts</button>}
              {notifications && <span>Desktop alerts are on</span>}
              {!nango && <button type="button" className="secondary" disabled={busy} onClick={() => void updateConnection("disconnect")}>Disconnect mailbox</button>}
            </div>
          </> : <>
            <p>Does Microsoft ask for approval? Ask your college IT team to allow CampusTrack to read your Outlook mail.</p>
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

    {message && <p className={styles.alert} role="status">{message} {hasSavedNotice && accountId && <Link href="/dashboard">View dashboard</Link>}</p>}
    <section className={styles.feed} aria-labelledby="reviews">
      <h2 className={styles.reviewTitle} id="reviews" ref={alertsHeading} tabIndex={-1}>Hiring alerts
        {pendingCount > 0 && <span>{pendingCount} to review</span>}
      </h2>
      {!visibleNotices.length && !imports.length && <div className={styles.empty}>
        <h3>{provider ? "No hiring alerts yet" : "Your inbox isn’t connected yet"}</h3>
        <p>{provider ? "Matching placement emails will appear here." : displaySample ? "Connect your college inbox or preview the sample alert to see what comes through." : "Reconnect your college inbox to resume automatic imports."}</p>
      </div>}
      {imports.slice(0, 20).map((entry) => <article key={entry.id} className={styles.panel}>
        <div className={styles.cardTitle}>
          <div><p className={styles.noticeSource}>Added to your tracker</p><h3>{entry.company}</h3><p>{entry.role}</p></div>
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
        const sample = notice.id === "sample:campus-hiring";
        const isSaved = saved.has(notice.id);
        const requiresForm = notice.formRequired || Boolean(notice.placementFormUrl);
        return <form key={notice.id} className={styles.panel} noValidate onSubmit={(event) => save(event, notice)}>
          <div className={styles.cardTitle}>
            <div>
              <p className={styles.noticeSource}>{sample ? "Sample notice" : notice.sender ? "From " + notice.sender : notice.subject || "Imported email"}</p>
              <h3>{notice.company || "Company to confirm"}</h3>
              <p>{notice.role || "Role to confirm"}</p>
            </div>
            <span className="badge warn">{isSaved ? "Saved" : requiresForm ? "Form filling" : "Review needed"}</span>
          </div>
          <dl className={styles.noticeFacts}>
            <div><dt>Deadline</dt><dd>{notice.deadline ? formatDate(notice.deadline) : "Check the notice"}</dd></div>
            <div><dt>Next step</dt><dd>{requiresForm ? "Fill application form" : "Review and apply"}</dd></div>
          </dl>
          {notice.noticeEligibility && <p>{notice.noticeEligibility}</p>}
          {notice.noticeProcess && <p>{notice.noticeProcess}</p>}
          {notice.rounds.length > 0 && <ul>{notice.rounds.map(({ name, date }) => <li key={name}>{name} {date && formatDate(date)}</li>)}</ul>}
          {!sample && <>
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
              <button className="primary" type="submit" disabled={!accountId || isSaved || Boolean(saving) || !notice.company.trim() || !notice.role.trim()}>
                {isSaved ? "Saved to tracker" : saving === notice.id ? "Saving…" : "Save to tracker"}
              </button>
              {!accountId && <small>Sign in to save this notice to your tracker.</small>}
              {(!notice.company.trim() || !notice.role.trim()) && <small>Confirm the company and role before saving.</small>}
            </div>
          </>}
        </form>;
      })}
    </section>
  </main>;
}
