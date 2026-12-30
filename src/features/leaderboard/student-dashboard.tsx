import Link from "next/link";
import type { StudentApplicationProfile } from "./application-ranking";
import styles from "./leaderboard.module.css";

const dateLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function formatDay(date: string) {
  return dateLabel.format(new Date(date + "T00:00:00Z"));
}

export function StudentDashboard({ profile }: { profile: StudentApplicationProfile }) {
  const companiesToday = profile.companies.filter(company => company.today > 0);
  const activeDays = profile.activity.filter(day => day.count > 0).length;
  return <main className={`${styles.page} ${styles.studentDashboard}`}>
    <header className={styles.heading}>
      <Link className={styles.backLink} href="/leaderboard">← Leaderboard</Link>
      <h1>{profile.name}</h1>
    </header>

    <dl className={styles.stats} aria-label="Application stats">
      <div className={styles.card}><dt>Rank</dt><dd>#{profile.rank}</dd></div>
      <div className={styles.card}><dt>Total applied</dt><dd>{profile.applied}</dd></div>
      <div className={styles.card}><dt>Applied today</dt><dd>{profile.appliedToday}</dd></div>
      <div className={styles.card}><dt>Current streak</dt><dd>{profile.currentStreak} <span>{profile.currentStreak === 1 ? "day" : "days"}</span></dd></div>
    </dl>

    <div className={styles.dashboardGrid}>
      <section className={styles.card} aria-labelledby="application-activity">
        <h2 id="application-activity">Application activity</h2>
        <p>{activeDays} active {activeDays === 1 ? "day" : "days"} in the last 12 weeks · IST</p>
        <div className={styles.heatmap} role="img" aria-label={`Application activity for the last 84 days. ${profile.activity.filter(day => day.count > 0).map(day => `${formatDay(day.day)}: ${day.count}`).join("; ") || "No dated submissions"}`}>
          {profile.activity.map(day => <span key={day.day} data-level={Math.min(4, day.count)}
            data-today={day.day === profile.activity.at(-1)?.day || undefined}
            title={`${formatDay(day.day)} · ${day.count} ${day.count === 1 ? "application" : "applications"}`} />)}
        </div>
        <p className={styles.note}>{formatDay(profile.activity[0].day)} – {formatDay(profile.activity[profile.activity.length - 1].day)}</p>
        {profile.undated > 0 && <p className={styles.note}>Older applications without a recorded submission date count toward the total.</p>}
      </section>

      <section className={styles.card} aria-labelledby="applications-today">
        <h2 id="applications-today">Applied today</h2>
        {companiesToday.length === 0 ? <p>No applications submitted today.</p> :
          <ul className={styles.companies}>{companiesToday.map(company => <li key={company.name}>
            <span>{company.name}</span><strong>{company.today}</strong>
          </li>)}</ul>}
      </section>
    </div>

    <section className={styles.card} aria-labelledby="submitted-companies">
      <h2 id="submitted-companies">Companies applied to</h2>
      <table className={styles.rankings}>
        <thead><tr><th scope="col">Company</th><th scope="col">Last submitted</th><th scope="col">Applied</th></tr></thead>
        <tbody>{profile.companies.map(company => <tr key={company.name}>
          <th scope="row">{company.name}</th>
          <td>{company.latest ? <time dateTime={company.latest}>{formatDay(company.latest)}</time> : "Unknown"}</td>
          <td>{company.count}</td>
        </tr>)}</tbody>
      </table>
    </section>
  </main>;
}
