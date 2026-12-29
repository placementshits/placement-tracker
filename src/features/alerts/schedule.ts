import type { Application } from "../applications/models";

export interface ScheduledItem {
  entry: Application;
  date: string;
  title: string;
  type: "Application deadline" | "Placement round" | "Next action";
}

export function weekItems(entries: Application[], lastDay: string): ScheduledItem[] {
  const items: ScheduledItem[] = [];
  for (const entry of entries) {
    if (entry.status === "Rejected") continue;
    const add = (date: string | undefined, title: string, type: ScheduledItem["type"]) => {
      if (date && date <= lastDay) items.push({ entry, date, title, type });
    };
    if (entry.status === "Saved") add(entry.deadline, "Apply", "Application deadline");
    if (entry.status === "Form filling" && !entry.actionDone && !(entry.nextAction && entry.actionDate === entry.deadline)) {
      add(entry.deadline, "Fill application form", "Application deadline");
    }
    if (entry.nextAction && !entry.actionDone) add(entry.actionDate, entry.nextAction, "Next action");
    if (entry.status === "Offer" || entry.status === "Selected") continue;
    for (const round of entry.rounds) {
      if (round.outcome === "Planned" || round.outcome === "Scheduled") add(round.date, round.name, "Placement round");
    }
  }
  return items.sort((a, b) => a.date.localeCompare(b.date));
}
