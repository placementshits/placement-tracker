import { parsePlacementNotice } from "@/features/notices/parse-placement-notice";

export const providers = ["google", "microsoft", "nango-gmail", "nango-outlook"] as const;
export type MailProvider = typeof providers[number];

export function safePlacementFormUrl(value: string) {
  const url = URL.parse(value.trim());
  return url?.protocol === "https:" && !url.username && !url.password && value.length <= 1200 ? url.href : "";
}

export function readPlacementEmail(subject: string, body: string) {
  const text = body.slice(0, 12000);
  const formLine = text.split(/\r?\n/).find((line) =>
    /(?:\b(?:application|registration|google|microsoft|interest) form\b|\bform (?:link|required)\b|\b(?:fill|complete|submit|register)\b.{0,32}\bform\b)/i.test(line)
  );
  const linkLine = formLine?.includes("https://") ? formLine :
    text.split(/\r?\n/).find((line) => /https:\/\/(?:forms\.gle\/|docs\.google\.com\/forms\/|forms\.office\.com\/|forms\.cloud\.microsoft\/)/i.test(line));
  const link = linkLine?.match(/https:\/\/[^\s<>"']+/i)?.[0]?.replace(/[),.;]+$/, "") ?? "";
  const parsed = parsePlacementNotice(subject.slice(0, 200).replace(/^subject:\s*/i, "") + "\n" + text);
  return {
    ...parsed,
    formRequired: Boolean(formLine || link),
    placementFormUrl: safePlacementFormUrl(link),
  };
}

export type PlacementEmail = ReturnType<typeof readPlacementEmail> & {
  id: string;
  subject: string;
  sender?: string;
};

export const providerLabels: Record<MailProvider, string> = {
  "nango-gmail": "Gmail",
  "nango-outlook": "Outlook",
  google: "Google Workspace / Gmail",
  microsoft: "Microsoft 365 / Outlook",
};
