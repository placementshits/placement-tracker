import type { Application } from "@/features/applications/models";
import { parsePlacementNotice } from "@/features/notices/parse-placement-notice";

export const providers = ["google", "microsoft", "nango-gmail", "nango-outlook"] as const;
export type MailProvider = typeof providers[number];

export function safePlacementFormUrl(value: string) {
  const url = URL.parse(value.trim());
  return url?.protocol === "https:" && !url.username && !url.password && value.length <= 1200 ? url.href : "";
}

export function readPlacementEmail(subject: string, body: string) {
  const text = body.slice(0, 12000);
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const formContext = /(?:\b(?:application|registration|google|microsoft|interest) form\b|\bform (?:link|required)\b|\b(?:application|registration) link\b|\b(?:apply|register) here\b|\b(?:fill|complete|submit|register)\b.{0,32}\bform\b)/i;
  const urls = (line: string) => [...line.matchAll(/https:\/\/[^\s<>"']+/gi)]
    .map(([url]) => safePlacementFormUrl(url.replace(/[),.;]+$/, ""))).filter(Boolean);
  const knownForm = (url: string) => /^https:\/\/(?:forms\.gle\/|docs\.google\.com\/forms\/|forms\.office\.com\/|forms\.cloud\.microsoft\/)/i.test(url);
  const contextual = new Set<string>();
  let formMentioned = false;
  for (const [index, line] of lines.entries()) {
    if (!formContext.test(line)) continue;
    formMentioned = true;
    for (const url of urls(line)) contextual.add(url);
    const next = lines[index + 1];
    if (/[:–—-]$/.test(line) && next?.startsWith("https://")) {
      for (const url of urls(next)) contextual.add(url);
    }
  }
  const known = [...new Set((contextual.size ? [...contextual] : lines.flatMap(urls)).filter(knownForm))];
  const candidates = known.length ? known : [...contextual];
  const heading = subject.slice(0, 200).replace(/^subject:\s*/i, "").trim();
  const posting = heading.match(/^(?:campus (?:placement|hiring|recruitment)|placement drive)\s*\|\s*([^|]{1,120}?)\s+at\s+([^|]{1,100}?)(?:\s*\||$)/i);
  const postingFields = posting ? "Company: " + posting[2].trim() + "\nRole: " + posting[1].trim() + "\n" : "";
  const parsed = parsePlacementNotice(heading + "\n" + postingFields + text, { ambiguousNumericDates: true });
  return {
    ...parsed,
    formRequired: formMentioned || candidates.length > 0,
    placementFormUrl: candidates.length === 1 ? candidates[0] : "",
  };
}

export type PlacementEmail = ReturnType<typeof readPlacementEmail> & {
  id: string;
  subject: string;
  sender?: string;
};

export function canAutoImportPlacementEmail(notice: PlacementEmail) {
  return Boolean(notice.company.trim() && notice.role.trim() && notice.deadline &&
    (!notice.formRequired || safePlacementFormUrl(notice.placementFormUrl)));
}

export function placementEmailApplication(notice: PlacementEmail, importedAt = new Date().toISOString()): Application {
  const formUrl = safePlacementFormUrl(notice.placementFormUrl);
  const needsForm = notice.formRequired || Boolean(formUrl);
  return {
    id: notice.id, company: notice.company.trim(), role: notice.role.trim(),
    status: needsForm ? "Form filling" : "Saved", source: "Placement inbox",
    eligibility: "Check requirements", deadline: notice.deadline,
    noticeEligibility: notice.noticeEligibility, noticeProcess: notice.noticeProcess,
    placementFormUrl: formUrl, nextAction: needsForm ? "Fill application form" : "",
    actionDate: needsForm ? notice.deadline : "", rounds: notice.rounds, mailImportedAt: importedAt,
  };
}

export const providerLabels: Record<MailProvider, string> = {
  "nango-gmail": "Gmail",
  "nango-outlook": "Outlook",
  google: "Google Workspace / Gmail",
  microsoft: "Microsoft 365 / Outlook",
};
