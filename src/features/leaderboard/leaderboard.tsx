"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { dateKey } from "@/lib/dates";
import { loadDisplayName, loadPrepWeek, saveDisplayName } from "./weekly-progress";
import styles from "./leaderboard.module.css";

const dayLabel = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const rangeLabel = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const samples = [
  { name: "Aarav Rao", points: 6 },
  { name: "Sofia Lin", points: 5 },
  { name: "Maya Patel", points: 4 },
  { name: "Devon Kim", points: 3 },
];

export function Leaderboard({ accountId }: { accountId: string }) {
  const [displayName, setDisplayName] = useState("");
  const [name, setName] = useState("");
  const [week, setWeek] = useState<ReturnType<typeof loadPrepWeek>>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function refresh() {
      try {
        setDisplayName(loadDisplayName(accountId));
        setWeek(loadPrepWeek(accountId));
        setReady(true);
      } catch {
        setError("This browser could not load your leaderboard progress.");
      }
    }
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
      window.clearInterval(timer);
    };
  }, [accountId]);

  function updateParticipation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = displayName ? "" : name.trim();
    if (!displayName && !next) {
      setError("Enter a display name to join.");
      return;
    }
    try {
      saveDisplayName(accountId, next);
      setDisplayName(next);
      setName("");
      setError("");
    } catch {
      setError("This browser could not save your participation preference.");
    }
  }

  const today = ready ? dateKey() : "";
  const points = week.filter(({ done }) => done).length;
  const todayDone = week.some(({ date, done }) => date === today && done);
  const rankings = samples.map((entry) => ({ ...entry, own: false }));
  if (displayName && points) rankings.push({ name: displayName, points, own: true });
  rankings.sort((a, b) => b.points - a.points);

  return <main className={styles.page}>
    <header className={styles.heading}>
      <span className={styles.icon} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M8 21h8m-4-6v6M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4" /></svg>
      </span>
      <h1>Weekly Prep Leaderboard</h1>
      <p>Earn 1 point on each day you save a completed interview prep item.</p>
    </header>

    <section className={styles.card} aria-labelledby="my-prep-progress">
      <div className={styles.sectionHeading}>
        <div>
          <h2 id="my-prep-progress">My weekly progress</h2>
          {week.length > 0 && <p>{rangeLabel.formatRange(new Date(week[0].date + "T12:00:00"), new Date(week[6].date + "T12:00:00"))} · Monday to Sunday</p>}
        </div>
        {ready && <strong className={styles.points} aria-label={points + " of 7 weekly points"}>{points} / 7 <span>points</span></strong>}
      </div>
      {ready && <ol className={styles.week} aria-label="Points by day">
        {week.map(({ date, done }) => <li key={date} className={done ? styles.done : undefined}
          aria-current={date === today ? "date" : undefined}>
          <span>{dayLabel.format(new Date(date + "T12:00:00"))}</span>
          <strong aria-label={done ? "One point earned" : "No point earned"}>{done ? "✓" : "–"}</strong>
        </li>)}
      </ol>}
      {ready && <div className={styles.nextStep}>
        <p>{todayDone ? "You earned today’s point." : "Open an application and save a checked item in its prep checklist."}</p>
        <Link href="/dashboard" className="secondary">Go to applications</Link>
      </div>}
    </section>

    <section className={styles.card} aria-labelledby="leaderboard-participation">
      <div className={styles.sectionHeading}>
        <div>
          <h2 id="leaderboard-participation">{displayName ? "You joined the preview" : "Join the leaderboard"}</h2>
          <p>{displayName ? "Display name: " + displayName : "Pick a nickname to appear after earning your first point this week."}</p>
        </div>
      </div>
      <form className={styles.join} onSubmit={updateParticipation}>
        {!displayName && <label>Display name<input required maxLength={30} placeholder="e.g. PrepPilot" value={name} onChange={(event) => setName(event.target.value)} /></label>}
        <button type="submit" disabled={!ready} className={displayName ? "secondary" : "primary"}>
          {displayName ? "Leave leaderboard" : "Join leaderboard"}
        </button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </section>

    <section className={styles.card} aria-labelledby="sample-rankings">
      <div className={styles.sectionHeading}>
        <div>
          <h2 id="sample-rankings">Sample rankings</h2>
          <p>Example students. Your preview entry is visible only in this browser.</p>
        </div>
      </div>
      <table className={styles.rankings}>
        <thead><tr><th scope="col">Rank</th><th scope="col">Display name</th><th scope="col">Points</th></tr></thead>
        <tbody>
          {rankings.map((entry) => <tr key={entry.own ? "my-entry" : entry.name} className={entry.own ? styles.myEntry : undefined}>
            <td>{rankings.findIndex(({ points }) => points === entry.points) + 1}</td>
            <th scope="row">{entry.name}{entry.own && <span> (you)</span>}</th>
            <td>{entry.points}</td>
          </tr>)}
        </tbody>
      </table>
    </section>
  </main>;
}
