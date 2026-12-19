import { element } from "../../lib/browser-dom";
import { dateKey } from "../../lib/dates";

function calendarText(value) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/[;,]/g, "\\$&");
}

function foldCalendarLine(line) {
  const encoder = new TextEncoder();
  let bytes = 0;
  let folded = "";
  for (const char of line) {
    const length = encoder.encode(char).length;
    if (bytes + length > 75) {
      folded += "\r\n ";
      bytes = 1;
    }
    folded += char;
    bytes += length;
  }
  return folded;
}

function reminderCalendar({ id, company, role, deadline }, tomorrow, now = new Date()) {
  const date = deadline.replaceAll("-", "");
  const timestamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const title = calendarText("Application due: " + company);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Placement Tracker//Deadline Reminder//EN",
    "BEGIN:VEVENT",
    "UID:" + id + "@placement-tracker.local",
    "DTSTAMP:" + timestamp,
    "DTSTART:" + date + "T090000",
    "DTEND:" + date + "T091500",
    "SUMMARY:" + title,
    "DESCRIPTION:" + calendarText("Application deadline for " + role + " at " + company + ". Check the posting for the exact cutoff time."),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:" + (deadline === tomorrow ? "PT0S" : "-P1D"),
    "DESCRIPTION:" + title,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].map(foldCalendarLine).join("\r\n");
}

export function canDownloadReminder({ company, role, status, deadline }) {
  return company && role && status === "Saved" && /^\d{4}-\d{2}-\d{2}$/.test(deadline ?? "") && deadline >= dateKey(1);
}

export function downloadReminder(details) {
  if (!canDownloadReminder(details)) return;
  const id = details.id ?? crypto.randomUUID();
  const calendar = reminderCalendar({ ...details, id }, dateKey(1));
  const url = URL.createObjectURL(new Blob([calendar], { type: "text/calendar;charset=utf-8" }));
  const link = element("a");
  link.href = url;
  link.download = "placement-deadline-" + details.deadline + ".ics";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
