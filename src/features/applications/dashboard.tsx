import Link from "next/link";

export function Dashboard() {
  return (
        <main>
          <section className="page-intro" aria-labelledby="page-title">
            <div>
              <h1 id="page-title" tabIndex={-1}>My placements</h1>
              <p>Track applications, check eligibility, and stay on top of each round.</p>
              <p className="storage-label" id="workspace-status" role="status">Loading your private tracker…</p>
            </div>
            <div className="intro-actions">
              <button type="button" className="secondary" id="paste-placement-notice">Paste placement notice</button>
              <a id="dashboard-connect-email" className="secondary email-connect" hidden href="/placement-inbox#connect-inbox">Connect email</a>
              <a className="primary" id="add-application" href="/apply">Add Application</a>
              <button type="button" className="secondary" id="edit-profile">Eligibility profile</button>
            </div>
          </section>

          <section className="application-panel week-panel" aria-labelledby="dashboard-prep-rank">
            <div className="panel-header">
              <div>
                <h2 id="dashboard-prep-rank">Application Leaderboard</h2>
              </div>
              <Link className="secondary" href="/leaderboard">View leaderboard</Link>
            </div>
          </section>

          <section className="application-panel inbox-alerts" id="today-inbox-alerts" aria-labelledby="today-inbox-title" hidden>
            <div className="panel-header"><div><h2 id="today-inbox-title">Today’s hiring alerts</h2><p className="section-description" id="today-inbox-count"></p></div>
              <a className="secondary" href="/placement-inbox">View inbox</a>
            </div>
            <ul className="week-list" id="today-inbox-list"></ul>
          </section>

          <section className="due-today" id="due-today" aria-labelledby="due-today-title" hidden>
            <details open>
              <summary><h2 id="due-today-title">Due Today</h2><span id="due-today-count"></span></summary>
              <ul id="due-today-items"></ul>
            </details>
          </section>

          <dl className="metrics">
            <div><dt>Applications</dt><dd id="total-count">0</dd></div>
            <div><dt>In progress</dt><dd id="active-count">0</dd></div>
            <div><dt>Offers</dt><dd id="offer-count">0</dd></div>
            <div><dt>Deadlines in 7 days</dt><dd id="deadline-count">0</dd></div>
          </dl>

          <div className="dashboard-updates">
            <section className="application-panel" id="next-interview" aria-labelledby="next-interview-title" hidden>
              <div className="panel-header"><h2 id="next-interview-title">Next interview</h2></div>
              <ul className="week-list" id="next-interview-list"></ul>
            </section>
            <section className="application-panel" id="dashboard-activity" aria-labelledby="dashboard-activity-title" hidden>
              <div className="panel-header"><h2 id="dashboard-activity-title">Recent activity</h2></div>
              <ul className="week-list" id="dashboard-activity-list"></ul>
            </section>
          </div>

          <div className="application-toolbar">
            <nav className="application-views" aria-label="Application views">
              <button type="button" className="secondary" data-application-view="all" aria-pressed="true">All applications</button>
              <button type="button" className="secondary" data-application-view="ongoing" aria-pressed="false">
                Ongoing applications <span id="ongoing-view-count" className="application-view-count" aria-hidden="true">0</span>
              </button>
              <button type="button" className="secondary" data-application-view="due" aria-pressed="false">
                Due today <span id="due-view-count" className="application-view-count" aria-hidden="true">0</span>
              </button>
            </nav>
            <button type="button" className="secondary" id="deadline-notifications" aria-describedby="deadline-notification-status">Enable deadline notifications</button>
          </div>
          <p className="deadline-notification-status" id="deadline-notification-status" role="status"></p>

          <section className="application-panel" aria-labelledby="applications-title">
            <div className="panel-header">
              <h2 id="applications-title">My Applications</h2>
              <div className="filters">
                <input type="search" id="search" aria-label="Search company or role" placeholder="Search company or role" />
                <select id="status-filter" aria-label="Filter by status"><option value="">All statuses</option></select>
              </div>
            </div>
            <div className="table-wrap" id="table-wrap" hidden>
              <table>
                <thead><tr><th scope="col">Company</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Eligibility</th><th scope="col">Next step</th><th scope="col">Prep PDF</th></tr></thead>
                <tbody id="application-rows"></tbody>
              </table>
            </div>
            <div className="empty" id="empty" hidden>
              <span className="empty-icon" aria-hidden="true">▤</span>
              <h3 id="empty-title"></h3>
              <p id="empty-message"></p>
            </div>
          </section>
          <section className="application-panel week-panel" aria-labelledby="week-title">
            <div className="panel-header">
              <div><h2 id="week-title">Next steps this week</h2><p className="section-description">Application deadlines, forms, and upcoming rounds.</p></div>
            </div>
            <ul className="week-list" id="week-list" hidden></ul>
            <p className="week-empty" id="week-empty">No upcoming items. Add a deadline, round date, or next-action date to an application.</p>
          </section>

          <p className="notice" id="notice" role="status" aria-live="polite"></p>
          <button type="button" className="secondary" id="import-local-workspace" hidden>Import applications and profile from this browser</button>
        </main>
  );
}
