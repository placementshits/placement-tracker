import type { InterviewPrep } from "@/features/applications/models";
import { dateKey } from "@/lib/dates";

const namePrefix = "campustrack.leaderboard-name.v1.";
const prepPrefix = "campustrack.leaderboard-day.v1.";

export function loadDisplayName(accountId: string) {
  return localStorage.getItem(namePrefix + accountId) ?? "";
}

export function saveDisplayName(accountId: string, name: string) {
  const key = namePrefix + accountId;
  if (name) localStorage.setItem(key, name);
  else localStorage.removeItem(key);
}

export function hasNewPrepCompletion(previous: InterviewPrep | undefined, next: InterviewPrep) {
  const completed = new Set((previous?.checklist ?? []).filter((item) => item.done).map((item) => item.text.toLowerCase()));
  return next.checklist.some((item) => item.done && !completed.has(item.text.toLowerCase()));
}

export function recordPrepDay(accountId: string, day = dateKey()) {
  const key = prepPrefix + accountId + "." + day;
  if (localStorage.getItem(key) === "1") return false;
  localStorage.setItem(key, "1");
  return true;
}

export function loadPrepWeek(accountId: string, now = new Date()) {
  const start = (now.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, offset) => {
    const date = dateKey(offset - start, now);
    return { date, done: localStorage.getItem(prepPrefix + accountId + "." + date) === "1" };
  });
}
