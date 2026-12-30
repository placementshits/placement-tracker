"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { rankingPageSize, type ApplicationLeaderboard } from "./application-ranking";
import styles from "./leaderboard.module.css";

const profileTones = ["stone", "blue", "clay", "teal", "amber"];

function profileInitials(name: string) {
  return name.trim().split(/\s+/u).slice(0, 2)
    .map(word => Array.from(word)[0] ?? "").join("").toLocaleUpperCase() || "S";
}

async function loadRanking<T>(accountId: string, parameters: Record<string, string>, signal: AbortSignal) {
  const response = await fetch("/api/leaderboard?" + new URLSearchParams(parameters), {
    cache: "no-store",
    signal,
    headers: { "x-workspace-account": accountId },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data as T;
}

export function Leaderboard({ accountId }: { accountId: string }) {
  const [page, setPage] = useState(1);
  const [board, setBoard] = useState<ApplicationLeaderboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let request: AbortController | undefined;
    async function refresh() {
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const next = await loadRanking<ApplicationLeaderboard>(accountId, { page: String(page) }, current.signal);
        if (current.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(next.total / rankingPageSize));
        if (page > lastPage) {
          setBoard(null);
          setPage(lastPage);
          return;
        }
        setBoard(next);
        setError("");
      } catch (failure) {
        if (!current.signal.aborted) setError(failure instanceof Error ? failure.message : "Rankings could not be loaded.");
      }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 20_000);
    return () => {
      request?.abort();
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [accountId, page]);

  function movePage(next: number) {
    setBoard(null);
    setError("");
    setPage(next);
  }

  const pageCount = Math.max(1, Math.ceil((board?.total ?? 0) / rankingPageSize));
  return <main className={styles.page}>
    <header className={styles.heading}>
      <h1>Application Leaderboard</h1>
    </header>

    {board?.me && <section className={styles.card} aria-labelledby="your-rank">
      <div className={styles.sectionHeading}>
        <div><h2 id="your-rank">Your progress</h2>
          <p>{board.me.applied} submitted {board.me.applied === 1 ? "application" : "applications"} · Rank {board.me.rank}</p>
        </div>
        <Link href="/dashboard" className={`secondary ${styles.dashboardLink}`}>Open my dashboard</Link>
      </div>
    </section>}

    <section className={styles.card} aria-labelledby="application-rankings" aria-busy={!board && !error}>
      <h2 id="application-rankings">Student rankings</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {!board && !error && <p role="status">Loading student rankings…</p>}
      {board && !board.students.length && <p>No student applications to rank yet.</p>}
      {board && board.students.length > 0 && <>
        <table className={styles.rankings}>
          <thead><tr><th scope="col">Rank</th><th scope="col">Student</th><th scope="col">Applied</th></tr></thead>
          <tbody>{board.students.map(student => {
            const tone = profileTones[Number.parseInt(student.id.slice(0, 2), 16) % profileTones.length];
            return <tr key={student.id} className={student.own ? styles.myEntry : undefined}>
              <td><span className={styles.rankBadge} data-rank={student.rank}>{student.rank}</span></td>
              <th scope="row">
                <Link href={`/leaderboard/${student.id}`} prefetch={false} className={styles.profileLink} data-tone={tone}>
                  <span className={styles.avatar} aria-hidden="true">{profileInitials(student.name)}</span>
                  <span className={styles.studentName}>{student.name}{student.own && <span className={styles.ownLabel}> (you)</span>}</span>
                </Link>
              </th>
              <td><span className={styles.applied}>{student.applied}</span></td>
            </tr>;
          })}</tbody>
        </table>
        {pageCount > 1 && <nav className={styles.pagination} aria-label="Leaderboard pages">
          <button type="button" className="secondary" disabled={page === 1} onClick={() => movePage(page - 1)}>Previous</button>
          <span>Page {page} of {pageCount}</span>
          <button type="button" className="secondary" disabled={page >= pageCount} onClick={() => movePage(page + 1)}>Next</button>
        </nav>}
      </>}
    </section>

  </main>;
}
