import { useState } from "react";
import styles from "./placement-preview.module.css";

const steps = [
  {
    label: "Add a notice",
    title: "Turn a notice into a draft",
    rows: ["Company and role", "Deadline and eligibility", "Interview rounds"],
  },
  {
    label: "Track it",
    title: "See what comes next",
    rows: ["Application saved", "Deadline reminder", "Upcoming round"],
  },
  {
    label: "Get ready",
    title: "Prepare for the next round",
    rows: ["Interview topics", "Practice checklist", "Prep plan PDF"],
  },
] as const;

export function PlacementPreview() {
  const [activeStep, setActiveStep] = useState(0);
  const step = steps[activeStep];

  return <aside id="how-it-works" className={styles.preview} aria-labelledby="workflow-title">
    <h2 id="workflow-title">See how it works</h2>
    <div className={styles.controls} aria-label="PlacementGo workflow" role="group">
      {steps.map(({ label }, index) => <button
        key={label}
        type="button"
        aria-pressed={index === activeStep}
        aria-controls="placement-preview-panel"
        onClick={() => setActiveStep(index)}
      >{label}</button>)}
    </div>
    <div id="placement-preview-panel" aria-live="polite" aria-atomic="true">
      <div className={styles.scene} data-step={activeStep} key={step.label}>
        <h3>{step.title}</h3>
        <ul>{step.rows.map(row => <li key={row}>{row}</li>)}</ul>
      </div>
    </div>
  </aside>;
}
