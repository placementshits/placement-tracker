import Link from "next/link";
import styles from "./privacy.module.css";

export const metadata = {
  description: "How PlacementGo handles sign-in, applications, connected inboxes, interview prep, and leaderboard information.",
};

const topics = [
  ["account", "Account and workspace"],
  ["inbox", "Connected inboxes"],
  ["prep", "AI interview prep"],
  ["leaderboard", "Leaderboard visibility"],
  ["browser", "Cookies and local storage"],
  ["providers", "Service providers"],
  ["retention", "Retention and removal"],
  ["choices", "Your choices and privacy requests"],
] as const;

export default function PrivacyPolicy() {
  const privacyEmail = process.env.PLACEMENTGO_PRIVACY_EMAIL?.trim();

  return <main className={styles.policy}>
      <header className={styles.heading}>
        <h1>Privacy Policy</h1>
        <p>This policy explains what PlacementGo uses to run your account, application tracker, and optional features. You can browse the homepage and Placement Kit and start a draft before signing in.</p>
      </header>

      <nav aria-label="Privacy policy sections" className={styles.contents}>
        <h2>On this page</h2>
        <ul>{topics.map(([id, title]) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}</ul>
      </nav>

      <div className={styles.sections}>
        <section id="account">
          <h2>Account and workspace</h2>
          <p>Clerk manages sign-in. If you choose Google, Google verifies your identity through Clerk. PlacementGo uses your Clerk account ID to identify your workspace. Your account name appears in your own navigation.</p>
          <p>Your workspace contains the information you save, such as company names, roles, application status, eligibility details, deadlines, interview rounds, notes, and prep plans. If you fill in the optional eligibility profile, PlacementGo uses your CGPA, branch, graduation year, and backlog count to compare with application requirements.</p>
        </section>

        <section id="inbox">
          <h2>Connected inboxes</h2>
          <p>Connecting Gmail or Outlook is optional and separate from signing in. Placement Inbox requests read access to look for hiring notices. The scan can read message identifiers, sender information, subjects, previews, and message text to find and parse relevant notices. With Nango, scans can run while PlacementGo is closed.</p>
          <p>When a notice is imported, PlacementGo saves the extracted application details, any detected form link, and an import identifier and timestamp in your tracker. When the connector uses Nango, Nango handles the mailbox authorization. Some Outlook connections request permission to stay connected between scans. Notices that need review retain the extracted fields, sender, and subject in your private Inbox. The database retains a message identifier after an import to prevent duplicates.</p>
          <p>You can disconnect from <Link href="/placement-inbox">Placement Inbox</Link> or revoke access from your mailbox provider’s account settings. Disconnecting stops future scans through that connection. You can remove previously imported entries in your dashboard.</p>
        </section>

        <section id="prep">
          <h2>AI interview prep</h2>
          <p>When you generate interview prep, PlacementGo sends the selected company, role, optional job description, and relevant hiring details to Groq. PlacementGo uses extracted job-description skills to guide web research. Use the prep fields for public hiring information. Saved job descriptions and plans stay with the application. Downloaded PDFs are copies on the device where you save them.</p>
        </section>

        <section id="leaderboard">
          <h2>Leaderboard visibility</h2>
          <p>When you record a submitted application, other signed-in students can see your display name, rank, and submitted application count on the <Link href="/leaderboard">leaderboard</Link>. Your read-only leaderboard profile shows submitted company names, counts, recorded submission dates, and activity streaks. Your deadlines, interview rounds, prep, and mailbox information stay in your workspace.</p>
        </section>

        <section id="browser">
          <h2>Cookies and local storage</h2>
          <p>Clerk uses cookies to manage sign-in sessions. PlacementGo uses session storage to keep an unsaved draft in the current tab, including while you sign in. Local browser storage remembers notification preferences and which inbox imports you’ve seen on that browser. It also helps avoid duplicate alerts or reimporting notices you dismissed.</p>
          <p>Browser notifications require permission. You can turn off deadline alerts in the dashboard or revoke site notification permission in your browser. Clearing site data can remove local preferences, end your session, and discard unsaved drafts. Workspace records stored on the server are managed from the dashboard.</p>
        </section>

        <section id="providers">
          <h2>Service providers</h2>
          <ul>
            <li><strong>Clerk and Google</strong> handle account authentication when you choose Google sign-in.</li>
            <li><strong>Google or Microsoft and Nango</strong> support mailbox access when you connect an inbox.</li>
            <li><strong>Groq</strong> processes the application details you submit for interview prep.</li>
            <li><strong>Vercel</strong> hosts the deployed app and handles web requests.</li>
          </ul>
          <p>Employer forms, research sources, and Placement Kit resources open on external sites. Those sites handle activity there under their own privacy policies.</p>
        </section>

        <section id="retention">
          <h2>Retention and removal</h2>
          <p>Saved applications, rounds, and prep live in PlacementGo’s PostgreSQL database. You can delete individual applications, including their saved rounds and prep, from your dashboard. The services that support sign-in, mailbox access, research, and hosting may retain operational records or backups under their own settings.</p>
        </section>

        <section id="choices">
          <h2>Your choices and privacy requests</h2>
          <p>You can review, correct, or remove your saved applications in the dashboard, disconnect an inbox, and manage browser alerts. Depending on where you live, you may also be able to request access, correction, or deletion of your personal information, or raise a privacy concern.</p>
          {privacyEmail && <p>Send privacy questions and requests to <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>.</p>}
        </section>
      </div>
  </main>;
}
