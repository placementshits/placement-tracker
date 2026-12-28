import type { Metadata } from "next";
import Link from "next/link";
import { ResourceDirectory } from "@/features/placement-kit/resource-directory";
import resources from "@/features/placement-kit/resources.json";
import styles from "@/features/placement-kit/placement-kit.module.css";
import brandStyles from "@/features/workspace-access/campus-track.module.css";

export const metadata: Metadata = {
  title: "Placement Kit | CampusTrack",
  description: "Find campus placement resources for coding, resumes, internships, interviews, and more.",
};

export default function PlacementKitPage() {
  return <>
    <header className="topbar">
      <div className="topbar-inner">
        <Link className={brandStyles.brand} href="/">CampusTrack</Link>
        <Link className={styles.trackLink} href="/apply">Start Tracking <span aria-hidden="true">→</span></Link>
      </div>
    </header>
    <main className={styles.page} aria-labelledby="placement-kit-title">
      <ResourceDirectory categories={resources} />
    </main>
  </>;
}
