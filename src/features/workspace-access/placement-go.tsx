"use client";

import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ClipboardEvent, type FormEvent } from "react";
import { ApplicationDialog } from "@/features/applications/application-dialog";
import { Dashboard } from "@/features/applications/dashboard";
import { jobDescriptionLimit, statuses, type Application, type PlacementRound, type ResearchPlan } from "@/features/applications/models";
import { TrackerRuntime } from "@/features/applications/tracker-runtime";
import { DraftResearch, type DraftResearchDetails } from "@/features/interview-prep/draft-research";
import { Leaderboard } from "@/features/leaderboard/leaderboard";
import { parsePlacementNotice } from "@/features/notices/parse-placement-notice";
import { ProfileDialog } from "@/features/student-profile/profile-dialog";
import { InboxIcon } from "@/features/placement-inbox/inbox-nav";
import { addApplicationToWorkspace, WorkspaceError } from "@/lib/workspace-storage";
import { PlacementIntroFlight, PlacementTrail } from "./placement-launch";
import { PlacementIcon as Icon, type PlacementIconName } from "./placement-icons";
import { PlacementPreview } from "./placement-preview";
import styles from "./placement-go.module.css";

type Screen = "home" | "apply" | "login" | "dashboard" | "leaderboard";

const draftKey = "placement-tracker.campus-draft.v1";
const noticeFields = ["company", "role", "deadline", "noticeEligibility", "noticeProcess", "roundNames"] as const;
const emptyDraft = {
  id: "", notice: "", company: "", role: "", deadline: "", noticeEligibility: "", jobDescription: "",
  noticeProcess: "", roundNames: "", status: "Saved" as Application["status"], rounds: [] as PlacementRound[],
  review: false, research: null as ResearchPlan | null, owner: "",
  autofilled: {} as Partial<Record<(typeof noticeFields)[number], string>>,
};
type Draft = typeof emptyDraft;

function HomeScreen({ signedIn }: { signedIn: boolean }) {
  return <main className={styles.home}>
    <section className={styles.hero}>
      <PlacementTrail>
        <span><Icon name="work" /></span>
        <span><Icon name="notice" /></span>
        <span><Icon name="rounds" /></span>
        <span><Icon name="trophy" /></span>
      </PlacementTrail>
      <div className={styles.heroCopy}>
        <h1>Stay on top of campus placements.</h1>
        <div className={styles.actions}>
          <Link className="primary" href={signedIn ? "/dashboard" : "/apply"}><Icon name="work" />{signedIn ? "Open Dashboard" : "Start Tracking"}</Link>
          <Link className="secondary" href="/placement-kit">Explore Placement Kit</Link>
        </div>
        {!signedIn && <p className={styles.small}>Already have an account? <Link href="/login">Sign in</Link></p>}
      </div>
      <PlacementPreview />
    </section>
    <section className={styles.featureSection} aria-labelledby="features-title">
      <h2 id="features-title">What you can do</h2>
      <div className={styles.features}>
        <Feature icon="notice" title="Add an application" href="/apply" description="Paste a placement notice to fill in the details, then review your draft." />
        <Feature icon="calendar" title="Deadline alerts" href="/dashboard" description="See what’s due today and turn on browser reminders." />
        <Feature id="interview-prep" icon="rounds" title="Interview prep" href="/placement-kit" description="Find practice resources and create a prep plan for a saved application." />
        <Feature icon="mail" title="Placement Inbox" href="/placement-inbox" description="Import hiring notices from Gmail or Outlook into your tracker." />
        <Feature icon="trophy" title="Leaderboard" href="/leaderboard" description="See your rank by submitted applications." />
        <Feature icon="notice" title="Placement Kit" href="/placement-kit" description="Browse resources for coding, aptitude, résumés, and mock interviews." />
      </div>
    </section>
    <section className={styles.homeCta} aria-labelledby="next-application-title">
      <h2 id="next-application-title">Ready for your next application?</h2>
      <Link className="primary" href={signedIn ? "/dashboard" : "/apply"}>
        {signedIn ? "Open Dashboard" : "Start Tracking"} <span aria-hidden="true">↗</span>
      </Link>
    </section>
  </main>;
}

function Feature({ icon, title, href, description, id }: {
  icon: PlacementIconName | "mail";
  title: string;
  href: string;
  description: string;
  id?: string;
}) {
  return <article id={id} className={styles.feature}>
    <Link href={href} className={`${styles.card} ${styles.featureLink}`}>
      <span className={styles.iconTile}>{icon === "mail" ? <InboxIcon className={styles.glyph} /> : <Icon name={icon} />}</span>
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <span className={styles.featureArrow} aria-hidden="true">↗</span>
    </Link>
  </article>;
}

export function PlacementGo({ screen, accountId, clerkReady, loginReturn = "/dashboard" }: {
  screen: Screen;
  accountId: string | null;
  clerkReady: boolean;
  loginReturn?: "/apply" | "/dashboard";
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [researchPending, setResearchPending] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const signedIn = Boolean(accountId);
  const reviewing = ready && signedIn && draft.review && (!draft.owner || draft.owner === accountId);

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

  function generateDraft(notice: string) {
    if (!notice.trim()) { setFeedback("Paste a placement notice first."); return; }
    const { rounds: parsedRounds, ...parsed } = parsePlacementNotice(notice);
    const values = { ...parsed, roundNames: parsedRounds.map(({ name }) => name).join("\n") };
    const hasFields = noticeFields.some((field) => Boolean(values[field]));
    const next = { ...draft, notice, autofilled: { ...draft.autofilled } };
    if (hasFields) {
      for (const field of noticeFields) {
        if (draft[field] && draft[field] !== draft.autofilled[field]) continue;
        next[field] = values[field];
        next.autofilled[field] = values[field];
        if (field === "roundNames") next.rounds = parsedRounds;
      }
    }
    updateDraft(next);
    setFeedback(hasFields ? "Draft filled. Review the details before adding." : "No placement details found. Enter the details below.");
  }

  function pasteNotice(event: ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = event.clipboardData.getData("text/plain");
    if (!pasted) return;
    const { value, selectionStart, selectionEnd, maxLength } = event.currentTarget;
    const remaining = maxLength - value.length + selectionEnd - selectionStart;
    if (remaining <= 0) return;
    event.preventDefault();
    generateDraft(value.slice(0, selectionStart) + pasted.slice(0, remaining) + value.slice(selectionEnd));
  }

  const rounds = [...new Set(draft.roundNames.split("\n").map((line) => line.trim()).filter(Boolean))].map((name): PlacementRound =>
    draft.rounds.find((round) => round.name.toLowerCase() === name.toLowerCase()) ?? { name, outcome: "Planned" });
  const interviewDate = rounds.find(({ name, outcome }) =>
    /\binterview\b/i.test(name) && ["Planned", "Scheduled"].includes(outcome))?.date ?? "";
  const details: DraftResearchDetails = {
    company: draft.company.trim(), role: draft.role.trim(), deadline: draft.deadline,
    noticeEligibility: draft.noticeEligibility.trim(), noticeProcess: draft.noticeProcess.trim(), interviewDate,
    ...(draft.jobDescription.trim() && { jobDescription: draft.jobDescription.trim() }),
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
      if (!accountId) router.push("/login?next=apply");
    } catch {
      setError("Your draft could not be retained. Allow browser storage and try again.");
    }
  }

  async function saveApplication() {
    if (!accountId || !reviewing || saving || researchPending) return;
    setError("");
    setSaving(true);
    const { company, role, deadline, noticeEligibility, noticeProcess, jobDescription } = details;
    const entry: Application = {
      id: draft.id, company, role, deadline, noticeEligibility, noticeProcess, jobDescription, status: draft.status, source: "Campus",
      eligibility: "Check requirements", rounds, research,
    };
    try {
      await addApplicationToWorkspace(accountId, entry);
      try { sessionStorage.removeItem(draftKey); } catch { /* The application was already saved. */ }
      setDraft(emptyDraft);
      router.replace("/dashboard");
    } catch (cause) {
      if (cause instanceof WorkspaceError && cause.status === 401) { window.location.assign("/login?next=apply"); return; }
      setError(cause instanceof WorkspaceError ? cause.message : "Your changes couldn’t be saved. Your draft is still here.");
    } finally { setSaving(false); }
  }

  return <>
    {screen === "home" && <PlacementIntroFlight />}

    {screen === "home" && <HomeScreen signedIn={signedIn} />}
    {screen === "apply" && <main className={styles.flow}>
      <Link className={styles.back} href={signedIn ? "/dashboard" : "/"}>← {signedIn ? "Back to dashboard" : "Back to home"}</Link>
      <div className={styles.pageHeading}><h1 id="application-step-title" tabIndex={-1}>{reviewing ? "Review Application" : "Add Application"}</h1><p>{reviewing ? details.company + " · " + details.role : "Paste a placement notice or enter the details yourself."}</p></div>
      {!reviewing && <>
      <section className={styles.card} aria-labelledby="paste-title">
        <h2 id="paste-title"><Icon name="notice" /> Paste placement notice</h2>
        <label>Placement notice<textarea rows={5} maxLength={12000} placeholder="Paste a notice from your placement cell" value={draft.notice} onPaste={pasteNotice} onChange={(event) => updateField("notice", event.target.value)} /></label>
        <div className={styles.actions}><button type="button" className="secondary" onClick={() => generateDraft(draft.notice)}>Fill from Notice</button></div>
        {feedback && <p role="status">{feedback}</p>}
      </section>
      <form className={styles.card} onSubmit={reviewApplication}>
        <h2><Icon name="work" /> Application Details</h2>
        <div className="field-grid">
          <label>Company name<input required maxLength={100} value={draft.company} onChange={(event) => updateField("company", event.target.value)} /></label>
          <label>Role<input required maxLength={120} value={draft.role} onChange={(event) => updateField("role", event.target.value)} /></label>
          <label>Application deadline<input type="date" value={draft.deadline} onChange={(event) => updateField("deadline", event.target.value)} /></label>
          <label>Status<select value={draft.status} onChange={(event) => updateField("status", event.target.value)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
        </div>
        <label>Job description (optional)<textarea rows={4} maxLength={jobDescriptionLimit}
          placeholder="Paste the role requirements to tailor interview prep" value={draft.jobDescription}
          onChange={(event) => updateField("jobDescription", event.target.value)} /></label>
        <details className={styles.optionalFields} open={Boolean(draft.noticeEligibility || draft.noticeProcess || draft.roundNames)}>
          <summary>Eligibility and interview rounds <span>(optional)</span></summary>
          <div className="field-grid">
            <label>Eligibility<textarea rows={3} maxLength={1200} value={draft.noticeEligibility} onChange={(event) => updateField("noticeEligibility", event.target.value)} /></label>
            <label>Hiring process<textarea rows={3} maxLength={1200} value={draft.noticeProcess} onChange={(event) => updateField("noticeProcess", event.target.value)} /></label>
            <label>Round names, one per line<textarea rows={3} maxLength={1200} value={draft.roundNames} onChange={(event) => updateField("roundNames", event.target.value)} /></label>
          </div>
        </details>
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
          <p className="field-hint">Signed-in students can see your name and submitted companies on the leaderboard.</p>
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

    {screen === "login" && <main className={styles.signIn}>
      <Link className={styles.back} href={loginReturn === "/apply" ? "/apply" : "/"}>← {loginReturn === "/apply" ? "Back to draft" : "Back to home"}</Link>
      <section aria-label="Sign in">
        {clerkReady ? (
          <SignIn routing="path" path="/login" withSignUp oauthFlow="redirect"
            forceRedirectUrl={loginReturn} signUpForceRedirectUrl={loginReturn}
            appearance={{ elements: { rootBox: styles.clerkRoot, cardBox: styles.clerkRoot, headerTitle: styles.clerkTitle } }} />
        ) : <p>Sign-in is unavailable. Try again later.</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>}

    {screen === "dashboard" && accountId && <><Dashboard /><ApplicationDialog /><ProfileDialog /><TrackerRuntime key={accountId} accountId={accountId} /></>}
    {screen === "leaderboard" && accountId && <Leaderboard key={accountId} accountId={accountId} />}
  </>;
}
