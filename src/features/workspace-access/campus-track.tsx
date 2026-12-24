"use client";

import Link from "next/link";
import { SignIn, SignOutButton } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ApplicationDialog } from "@/features/applications/application-dialog";
import { Dashboard } from "@/features/applications/dashboard";
import { statuses, type Application, type PlacementRound, type ResearchPlan } from "@/features/applications/models";
import { TrackerRuntime } from "@/features/applications/tracker-runtime";
import { DraftResearch, type DraftResearchDetails } from "@/features/interview-prep/draft-research";
import { parsePlacementNotice } from "@/features/notices/parse-placement-notice";
import { ProfileDialog } from "@/features/student-profile/profile-dialog";
import { dateKey } from "@/lib/dates";
import { addApplicationToWorkspace, WorkspaceError } from "@/lib/workspace-storage";
import styles from "./campus-track.module.css";

type Screen = "home" | "apply" | "login" | "dashboard" | "leaderboard";

const draftKey = "placement-tracker.campus-draft.v1";
const leaderboardKey = "placement-tracker.leaderboard-preview.v1";
const emptyDraft = {
  id: "", notice: "", company: "", role: "", deadline: "", noticeEligibility: "",
  noticeProcess: "", roundNames: "", status: "Saved" as Application["status"], rounds: [] as PlacementRound[],
  review: false, research: null as ResearchPlan | null, owner: "",
};
type Draft = typeof emptyDraft;

const iconPaths = {
  work: "M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm-2 6h20m-12 0v2h4v-2",
  calendar: "M7 3v4m10-4v4M4 5h16a1 1 0 0 1 1 1v14H3V6a1 1 0 0 1 1-1zm-1 5h18m-13 5h2m4 0h2",
  rounds: "M8 12h8M3 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m13 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
  trophy: "M8 21h8m-4-6v6M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4",
  notice: "M6 3h9l4 4v14H6zm8 0v5h5M9 12h7m-7 4h7",
} as const;

function Icon({ name }: { name: keyof typeof iconPaths }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>;
}

function HomeScreen({ signedIn }: { signedIn: boolean }) {
  return <main className={styles.home}>
    <section className={styles.hero}>
      <div>
        <h1>Track campus applications, deadlines, and interview rounds in one place.</h1>
        <p>Turn a campus placement notice into an editable draft. See what’s due and stay ready for the next round.</p>
        <div className={styles.actions}>
          <Link className="primary" href="/apply"><Icon name="work" /> Start Tracking</Link>
          {signedIn ? <Link className="secondary" href="/dashboard">Open dashboard</Link> : <a className="secondary" href="#dashboard-preview">Preview dashboard</a>}
        </div>
        {!signedIn && <p className={styles.small}>Draft your first application before signing in.</p>}
      </div>
      <aside id="dashboard-preview" className={styles.heroPreview} aria-label="Dashboard example">
        <div className={styles.previewHeader}><span className={styles.iconTile}><Icon name="work" /></span><div><strong>My placements</strong><span>Example dashboard</span></div></div>
        <div className={styles.previewDue}><Icon name="calendar" /><div><strong>Due Today</strong><span>Stripe · Software Engineer Intern</span></div></div>
        <div className={styles.previewRow}><span className={styles.iconTile}><Icon name="work" /></span><div><strong>Stripe</strong><span>Software Engineer Intern</span></div><span className={styles.status}>Saved</span></div>
        <div className={styles.previewRow}><span className={styles.iconTile}><Icon name="rounds" /></span><div><strong>Interview rounds</strong><span>Assessment → Technical interview</span></div></div>
      </aside>
    </section>
    <section className={styles.features} aria-label="Tracker features">
      <Feature icon="work" title="Applications">Paste a notice and review the company, role, and eligibility before saving.</Feature>
      <Feature icon="calendar" title="Deadlines">See what’s due today and what’s coming up this week.</Feature>
      <Feature icon="rounds" title="Interview rounds">Track each round and keep your preparation checklist with the application.</Feature>
    </section>
  </main>;
}

function Feature({ icon, title, children }: { icon: keyof typeof iconPaths; title: string; children: ReactNode }) {
  return <article className={styles.card}><span className={styles.iconTile}><Icon name={icon} /></span><h2>{title}</h2><p>{children}</p></article>;
}

function Leaderboard() {
  const [name, setName] = useState("");
  const [joined, setJoined] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    try { setJoined(localStorage.getItem(leaderboardKey) ?? ""); }
    catch { setError("This browser could not load your preview preferences."); }
  }, []);

  function updateParticipation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = joined ? "" : name.trim();
    if (!joined && !next) return;
    try {
      if (next) localStorage.setItem(leaderboardKey, next);
      else localStorage.removeItem(leaderboardKey);
      setJoined(next);
      setName("");
      setError("");
    } catch { setError("This browser could not save your preview preferences."); }
  }

  return <main className={styles.flow}>
    <div className={styles.pageHeading}><span className={styles.iconTile}><Icon name="trophy" /></span><h1>Weekly Prep Leaderboard</h1><p>Compare preparation milestones. Application details stay private.</p></div>
    <section className={`${styles.card} ${styles.participation}`}><div><h2>Optional participation</h2><p>{joined ? `Preview joined as ${joined}.` : "Try the leaderboard with a display name."}</p><p>Preview only. Names and scores are not shared.</p></div>
      <form onSubmit={updateParticipation}>{!joined && <label>Display name <input required maxLength={30} value={name} onChange={(event) => setName(event.target.value)} /></label>}<button type="submit" className={joined ? "secondary" : "primary"}>{joined ? "Leave preview" : "Join preview"}</button></form>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
    <section className={`${styles.card} ${styles.rankings}`} aria-label="Sample rankings">
      <h2>Sample rankings</h2>
      <ol>{[["Aarav Rao", 6], ["Sofia Lin", 5], ["Maya Patel", 4], ["Devon Kim", 3]].map(([student, streak]) => <li key={student}><strong>{student}</strong><span>{streak}-day prep streak</span></li>)}</ol>
    </section>
  </main>;
}

export function CampusTrack({ screen, accountId, accountName, clerkReady, workspaceEnabled, canImportDemo = false }: {
  screen: Screen;
  accountId: string | null;
  accountName: string;
  clerkReady: boolean;
  workspaceEnabled: boolean;
  canImportDemo?: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [researchPending, setResearchPending] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const signedIn = Boolean(accountId);
  const storage = workspaceEnabled ? "database" : "browser";
  const reviewing = ready && signedIn && draft.review && (!draft.owner || draft.owner === accountId);
  const isTracker = screen === "dashboard" || screen === "leaderboard";

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(draftKey);
      const pending = stored ? { ...emptyDraft, ...JSON.parse(stored) } : emptyDraft;
      if (pending.owner && pending.owner !== accountId) {
        setDraft(emptyDraft);
      } else if (pending.review && accountId && !pending.owner) {
        const ownedDraft = { ...pending, owner: accountId };
        setDraft(ownedDraft);
        sessionStorage.setItem(draftKey, JSON.stringify(ownedDraft));
      } else {
        setDraft(pending);
      }
      if (screen === "login" && (accountId || !pending.id || !pending.company || !pending.role)) router.replace("/apply");
    } catch {
      setError("This browser could not recover your draft from this tab.");
    } finally { setReady(true); }
  }, [accountId, router, screen]);

  useEffect(() => {
    if (reviewing) document.getElementById("application-step-title")?.focus();
  }, [reviewing]);

  function updateDraft(next: Draft) {
    setDraft(next);
    try { sessionStorage.setItem(draftKey, JSON.stringify(next)); }
    catch { setError("This browser could not retain your draft between pages."); }
  }

  function updateField<K extends keyof Draft>(name: K, value: Draft[K]) {
    updateDraft({ ...draft, [name]: value });
  }

  function generateDraft() {
    if (!draft.notice.trim()) { setFeedback("Paste a placement notice or use the sample first."); return; }
    const parsed = parsePlacementNotice(draft.notice);
    const processRounds = parsed.noticeProcess.split("\n").flatMap((line) =>
      line.replace(/^[^:]+:\s*/, "").split(/\s*(?:→|->|;)\s*/)).map((name) => name.trim()).filter(Boolean);
    const roundNames = [...new Set([...processRounds, ...parsed.rounds.map(({ name }) => name)])].join("\n");
    updateDraft({
      ...draft,
      company: draft.company || parsed.company, role: draft.role || parsed.role,
      deadline: draft.deadline || parsed.deadline, noticeEligibility: draft.noticeEligibility || parsed.noticeEligibility,
      noticeProcess: draft.noticeProcess || parsed.noticeProcess,
      roundNames: draft.roundNames || roundNames, rounds: parsed.rounds,
    });
    const hasFields = Boolean(parsed.company || parsed.role || parsed.deadline || parsed.noticeEligibility || parsed.noticeProcess || parsed.rounds.length);
    setFeedback(hasFields ? "Draft generated. Review the fields below before adding." : "No labeled fields were found. Enter the details below or try the sample notice.");
  }

  const rounds = [...new Set(draft.roundNames.split("\n").map((line) => line.trim()).filter(Boolean))].map((name): PlacementRound =>
    draft.rounds.find((round) => round.name.toLowerCase() === name.toLowerCase()) ?? { name, outcome: "Planned" });
  const interviewDate = rounds.find(({ name, outcome }) =>
    /\binterview\b/i.test(name) && ["Planned", "Scheduled"].includes(outcome))?.date ?? "";
  const details: DraftResearchDetails = {
    company: draft.company.trim(), role: draft.role.trim(), deadline: draft.deadline,
    noticeEligibility: draft.noticeEligibility.trim(), noticeProcess: draft.noticeProcess.trim(), interviewDate,
  };
  const research = draft.research?.context === JSON.stringify(details) ? draft.research : null;

  function reviewApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!details.company || !details.role) { setError("Enter a company and role."); return; }
    if (rounds.length > 100 || rounds.some(({ name }) => name.length > 160)) {
      setError("Enter up to 100 rounds, with each name at most 160 characters.");
      return;
    }
    const pending = { ...draft, ...details, id: draft.id || crypto.randomUUID(), review: true, research, owner: accountId ?? "" };
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(pending));
      setDraft(pending);
      if (!accountId) router.push("/login");
    } catch {
      setError("Your draft could not be retained. Allow browser storage and try again.");
    }
  }

  async function saveApplication() {
    if (!accountId || !reviewing || saving || researchPending) return;
    setError("");
    setSaving(true);
    const { company, role, deadline, noticeEligibility, noticeProcess } = details;
    const entry: Application = {
      id: draft.id, company, role, deadline, noticeEligibility, noticeProcess, status: draft.status, source: "Campus",
      eligibility: "Check requirements", rounds, research,
    };
    try {
      await addApplicationToWorkspace(accountId, entry, storage);
      try { sessionStorage.removeItem(draftKey); } catch { /* The application was already saved. */ }
      setDraft(emptyDraft);
      router.replace("/dashboard");
    } catch (cause) {
      if (cause instanceof WorkspaceError && cause.status === 401) { window.location.assign("/login"); return; }
      setError(cause instanceof WorkspaceError ? cause.message : "Your changes couldn’t be saved. Your draft is still here.");
    } finally { setSaving(false); }
  }

  return <>
    <header className="topbar"><div className="topbar-inner">
      <Link className={styles.brand} href="/"><span className={styles.logo}><Icon name="work" /></span>CampusTrack</Link>
      {isTracker && signedIn && <nav className={styles.nav} aria-label="Tracker"><Link aria-current={screen === "dashboard" ? "page" : undefined} href="/dashboard"><Icon name="work" /> Applications</Link><Link aria-current={screen === "leaderboard" ? "page" : undefined} href="/leaderboard"><Icon name="trophy" /> Leaderboard</Link></nav>}
      <div className={styles.headerActions}>
        {signedIn && <span id="signed-in-name" className={styles.accountName} title={accountName || "My account"}>{accountName || "My account"}</span>}
        {isTracker && signedIn && <SignOutButton redirectUrl="/"><button type="button" className="secondary">Sign out</button></SignOutButton>}
        {screen === "home" && signedIn && <Link className="secondary" href="/dashboard">Dashboard</Link>}
      </div>
    </div></header>

    {screen === "home" && <HomeScreen signedIn={signedIn} />}
    {screen === "apply" && <main className={styles.flow}>
      <Link className={styles.back} href={signedIn ? "/dashboard" : "/"}>← {signedIn ? "Back to dashboard" : "Back to home"}</Link>
      <div className={styles.pageHeading}><h1 id="application-step-title" tabIndex={-1}>{reviewing ? "Review Application" : "Add Application"}</h1><p>{reviewing ? details.company + " · " + details.role : "Paste a placement notice or enter the details yourself."}</p></div>
      {!reviewing && <>
      <section className={styles.card} aria-labelledby="paste-title">
        <h2 id="paste-title"><Icon name="notice" /> Paste placement notice</h2>
        <label>Placement notice<textarea rows={5} maxLength={12000} placeholder="Paste a notice from your placement cell" value={draft.notice} onChange={(event) => updateField("notice", event.target.value)} /></label>
        <div className={styles.actions}><button type="button" className="primary" onClick={generateDraft}>Generate Draft</button><button type="button" className="secondary" onClick={() => updateField("notice", `Company: Stripe\nRole: Software Engineer Intern\nDeadline: ${dateKey()}\nEligibility: CSE and IT, minimum CGPA 7.0\nHiring process: Online assessment → Technical interview`)}>Fill sample notice</button></div>
        {feedback && <p role="status">{feedback}</p>}
      </section>
      <form className={styles.card} onSubmit={reviewApplication}>
        <h2><Icon name="work" /> Application Details</h2>
        <div className="field-grid">
          <label>Company name<input required maxLength={100} placeholder="e.g. Stripe" value={draft.company} onChange={(event) => updateField("company", event.target.value)} /></label>
          <label>Role<input required maxLength={120} placeholder="e.g. Software Engineer Intern" value={draft.role} onChange={(event) => updateField("role", event.target.value)} /></label>
          <label>Application deadline<input type="date" value={draft.deadline} onChange={(event) => updateField("deadline", event.target.value)} /></label>
          <label>Status<select value={draft.status} onChange={(event) => updateField("status", event.target.value)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
          <label>Eligibility<textarea rows={3} maxLength={1200} value={draft.noticeEligibility} onChange={(event) => updateField("noticeEligibility", event.target.value)} /></label>
          <label>Hiring process<textarea rows={3} maxLength={1200} value={draft.noticeProcess} onChange={(event) => updateField("noticeProcess", event.target.value)} /></label>
          <label>Round names, one per line<textarea rows={3} maxLength={1200} value={draft.roundNames} onChange={(event) => updateField("roundNames", event.target.value)} /></label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className={styles.actions}><button type="submit" className="primary" disabled={!ready}>Add Application</button></div>
      </form>
      </>}
      {reviewing && <>
        <DraftResearch className={styles.card} details={details} plan={research}
          pending={researchPending} disabled={saving} onPendingChange={setResearchPending}
          onPlan={(plan) => updateDraft({ ...draft, research: plan, owner: accountId ?? "" })} />
        <section className={styles.saveBar} aria-label="Save application">
          {error && <p className="error" role="alert">{error}</p>}
          {storage === "browser" && <p className="field-hint">Your dashboard is saved in this browser.</p>}
          <div className={styles.actions}>
            <button type="button" className="secondary" disabled={saving || researchPending} onClick={() => {
              setError("");
              updateDraft({ ...draft, review: false });
            }}>Edit details</button>
            <button type="button" className="primary" disabled={saving || researchPending} onClick={saveApplication}>
              {saving ? "Saving…" : "Save to Dashboard"}
            </button>
          </div>
        </section>
      </>}
    </main>}

    {screen === "login" && (!ready || !draft.id) && <main><p role="status">{error || "Opening your draft…"}</p></main>}
    {screen === "login" && ready && Boolean(draft.id) && <main className={styles.signIn}>
      <Link className={styles.back} href="/apply">← Back to draft</Link>
      <section aria-label="Sign in">
        {clerkReady ? (
          <SignIn routing="path" path="/login" withSignUp oauthFlow="redirect"
            forceRedirectUrl="/apply" signUpForceRedirectUrl="/apply"
            appearance={{ elements: { rootBox: styles.clerkRoot, cardBox: styles.clerkRoot, headerTitle: styles.clerkTitle } }} />
        ) : <p>Connect Clerk to enable Google sign-in. Your draft is still here.</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>}

    {screen === "dashboard" && accountId && <><Dashboard canImportDemo={canImportDemo} /><ApplicationDialog /><ProfileDialog /><TrackerRuntime key={accountId} accountId={accountId} storage={storage} /></>}
    {screen === "leaderboard" && signedIn && <Leaderboard />}
  </>;
}
