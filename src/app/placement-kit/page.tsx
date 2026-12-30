import type { Metadata } from "next";
import { ResourceDirectory } from "@/features/placement-kit/resource-directory";
import resources from "@/features/placement-kit/resources.json";
import styles from "@/features/placement-kit/placement-kit.module.css";

export const metadata: Metadata = {
  title: "Placement Kit | PlacementGo",
  description: "Find campus placement resources for coding, resumes, internships, interviews, and more.",
};

export default function PlacementKitPage() {
  return <main className={styles.page} aria-labelledby="placement-kit-title">
    <ResourceDirectory categories={resources} />
  </main>;
}
