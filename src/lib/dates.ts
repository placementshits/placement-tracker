const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

export function dateKey(daysFromToday = 0, reference = new Date()) {
  const date = new Date(reference.getTime());
  date.setDate(date.getDate() + daysFromToday);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return [date.getFullYear(), month, day].join("-");
}

export function formatDate(value: string) {
  return dateFormat.format(new Date(value + "T00:00:00"));
}
