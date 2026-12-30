import styles from "./placement-go.module.css";

const paths = {
  work: "M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm-2 6h20m-12 0v2h4v-2",
  calendar: "M7 3v4m10-4v4M4 5h16a1 1 0 0 1 1 1v14H3V6a1 1 0 0 1 1-1zm-1 5h18m-13 5h2m4 0h2",
  rounds: "M8 12h8M3 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m13 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
  trophy: "M8 21h8m-4-6v6M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4",
  notice: "M6 3h9l4 4v14H6zm8 0v5h5M9 12h7m-7 4h7",
  dashboard: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm-1 6h16m-9 0v10",
  kit: "M12 6c-2-2-5.5-2.5-9-1.5v14c3.5-1 7-.5 9 1.5 2-2 5.5-2.5 9-1.5v-14C17.5 3.5 14 4 12 6v14",
} as const;

export type PlacementIconName = keyof typeof paths;

export function PlacementIcon({ name }: { name: PlacementIconName }) {
  return <svg className={styles.glyph} viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}
