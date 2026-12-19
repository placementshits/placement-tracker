const noticeMonths = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function noticeDate(text: string) {
  const dates = new Set<string>();
  function add(rawYear: string | number, rawMonth: string | number, rawDay: string | number) {
    const year = Number(rawYear);
    const month = Number(rawMonth);
    const day = Number(rawDay);
    if (year < 1900 || year > 9999) return;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
      dates.add(date.toISOString().slice(0, 10));
    }
  }

  for (const [, year, month, day] of text.matchAll(/\b(\d{4})[./-](\d{1,2})[./-](\d{1,2})\b/g)) {
    add(year, month, day);
  }
  for (const [, day, month, year] of text.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/g)) {
    add(year, month, day);
  }
  for (const [, day, month, year] of text.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3,9})\.?[\s,-]+(\d{4})\b/gi)) {
    add(year, noticeMonths.indexOf(month.slice(0, 3).toLowerCase()) + 1, day);
  }
  for (const [, month, day, year] of text.matchAll(/\b([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?[\s,]+(\d{4})\b/gi)) {
    add(year, noticeMonths.indexOf(month.slice(0, 3).toLowerCase()) + 1, day);
  }
  return dates.size === 1 ? [...dates][0] : "";
}

export function parsePlacementNotice(text: string) {
  const rawLines = text.split(/[\r\n|]+/).map((line) => line.trim().replace(/\*\*/g, ""));
  const lines = rawLines.map((line) => line.replace(/^[-*•>]+\s*/, ""));
  function read(pattern: RegExp) {
    return lines.map((line) => line.match(pattern)?.[1]?.trim()).filter((value): value is string => Boolean(value));
  }
  function unique(values: string[]) {
    const matching = new Set(values);
    return matching.size === 1 ? values[0] : "";
  }
  function sections(pattern: RegExp) {
    const sections = [];
    for (let index = 0; index < lines.length; index++) {
      const match = lines[index].match(pattern);
      if (!match) continue;
      const [, label, value] = match;
      const details = value.trim() ? [value.trim()] : [];
      while (index + 1 < lines.length && /^[-*•]|^\d+[.)]\s/.test(rawLines[index + 1]) && !lines[index + 1].includes(":")) {
        index++;
        details.push(lines[index].replace(/^\d+[.)]\s*/, ""));
      }
      if (details.length) sections.push(label + ": " + details.join("; "));
    }
    return [...new Set(sections)].join("\n").slice(0, 1200);
  }
  const companies = read(/^(?:company(?: name)?|organisation|organization|employer)\s*[:–—-]\s*(.+)$/i);
  const roles = read(/^(?:(?:job\s+)?role|designation|position|job profile)\s*[:–—-]\s*(.+)$/i);
  const headline = lines.find((line) => /\s+is hiring\s+for\s+/i.test(line));
  const hiring = headline?.match(/^(.+?)\s+is hiring\s+for\s+(?:the (?:role|position) of\s+)?(.+?)\.?$/i);
  const deadlineLines = read(/^(?:application deadline|deadline|apply by|register by|(?:last|closing) date(?: (?:for|to) (?:apply|register|registration|applications?))?|registration (?:deadline|closes|ends))\s*(?:[:–—-]\s*|\s+)(.+)$/i);
  const eligibility = sections(/^(eligibility(?: criteria)?|eligible (?:branches|batches)|minimum cgpa|backlog rules)\s*[:–—-]\s*(.*)$/i);
  const process = sections(/^((?:selection|hiring|interview|recruitment|placement) process|(?:selection |interview )?rounds)\s*[:–—-]\s*(.*)$/i);
  const dateLines: [string, string[]][] = [
    ["Interview", read(/^(?:interview\s*(?:date|on|scheduled for)?|date of interview)\s*(?:[:–—-]\s*|\s+)(.+)$/i)],
    ["Placement drive", read(/^(?:placement drive|campus drive|drive)\s*(?:date|on)?\s*(?:[:–—-]\s*|\s+)(.+)$/i)],
    ["Online assessment", read(/^(?:online assessment|assessment|test)\s*(?:date|on)?\s*(?:[:–—-]\s*|\s+)(.+)$/i)],
  ];
  const rounds = dateLines.flatMap(([name, values]) => {
    const date = noticeDate(values.join("\n"));
    return date ? [{ name, date, outcome: "Scheduled" as const }] : [];
  }).sort((first, second) => first.date.localeCompare(second.date));

  return {
    company: (companies.length ? unique(companies) : hiring?.[1] || "").slice(0, 100),
    role: (roles.length ? unique(roles) : hiring?.[2] || "").slice(0, 120),
    deadline: noticeDate(deadlineLines.join("\n")),
    noticeEligibility: eligibility,
    noticeProcess: process,
    rounds,
  };
}
