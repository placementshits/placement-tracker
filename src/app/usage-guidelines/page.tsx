import Link from "next/link";
import styles from "@/features/workspace-access/placement-go.module.css";

export const metadata = { title: "Usage guidelines | PlacementGo" };

export default function UsageGuidelines() {
  return <main className={styles.flow}>
      <div className={styles.pageHeading}><h1>Usage guidelines</h1></div>
      <section className={styles.card}>
        <h2>Check details with the employer</h2>
        <p>Confirm deadlines, eligibility, and interview instructions with your placement office or the employer. PlacementGo helps you track your applications. Submit required forms through the employer or college portal.</p>
      </section>
      <section className={styles.card}>
        <h2>Share only what you’re allowed to share</h2>
        <p>Use an inbox you have permission to connect. Keep passwords, access codes, and confidential hiring material out of notices and application notes.</p>
      </section>
      <section className={styles.card}>
        <h2>Keep leaderboard activity accurate</h2>
        <p>Mark an application as applied after you submit it. Other signed-in students can see the company names and counts on your leaderboard profile.</p>
        <Link className={styles.textLink} href="/data-and-privacy">Privacy Policy</Link>
      </section>
  </main>;
}
