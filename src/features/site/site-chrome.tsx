import Link from "next/link";
import styles from "./site-chrome.module.css";

export function BrandMark({ id }: { id?: string }) {
  return <span id={id} className={styles.mark} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="7" width="18" height="14" rx="2" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18m-11 0v2h4v-2" />
      </svg>
  </span>;
}

export function BrandLink({ markId }: { markId?: string }) {
  return <Link className={styles.brand} href="/" aria-label="PlacementGo home">
    <BrandMark id={markId} />
    <span>PlacementGo</span>
  </Link>;
}

const footerSections = [
  { name: "Tracker", links: [["Start Tracking", "/apply"], ["My applications", "/dashboard"], ["Placement Inbox", "/placement-inbox"]] },
  { name: "Explore", links: [["Features", "/#features-title"], ["Placement Kit", "/placement-kit"], ["Leaderboard", "/leaderboard"]] },
  { name: "Help", links: [["How it works", "/#how-it-works"], ["Interview prep", "/#interview-prep"]] },
  { name: "Legal", links: [["Privacy Policy", "/data-and-privacy"], ["Usage guidelines", "/usage-guidelines"]] },
];

export function SiteFooter() {
  return <footer className={styles.footer}>
    <div className={styles.footerInner}>
      <div className={styles.footerGrid}>
        <div className={styles.footerIntro}>
          <BrandLink />
        </div>
        {footerSections.map(({ name, links }, index) => (
          <nav key={name} aria-labelledby={`footer-section-${index}`}>
            <h2 id={`footer-section-${index}`}>{name}</h2>
            <ul>{links.map(([label, href]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className={styles.footerBottom}>
        <span>© {new Date().getUTCFullYear()} PlacementGo</span>
        <Link href="/">Back to home <span aria-hidden="true">↗</span></Link>
      </div>
    </div>
  </footer>;
}
