import { formatDate } from "../../lib/dates";
import { classifyEvidence } from "./source-evidence.js";

const evidenceLabels = {
  official: "Official guidance",
  candidate_report: "Candidate report",
  unconfirmed: "Unconfirmed",
};

export function buildPrepDocument(details, plan, prep) {
  const sources = [];
  const sourceNumbers = new Map();
  const items = plan?.items ?? [];
  const plain = (text) => ({ text, refs: [] });
  const sourced = (category, label = "") => items.filter((item) => item.category === category).map((item) => {
    const refs = [];
    for (const source of item.sources) {
      if (!/^https?:\/\//i.test(source.url)) continue;
      if (!sourceNumbers.has(source.url)) {
        sources.push(source);
        sourceNumbers.set(source.url, sources.length);
      }
      const number = sourceNumbers.get(source.url);
      if (!refs.includes(number)) refs.push(number);
    }
    const evidence = classifyEvidence(details.company, item.evidence, item.sources);
    const prefix = [label, evidenceLabels[evidence]].filter(Boolean).join(" · ");
    return { text: (prefix ? prefix + " — " : "") + item.text, refs };
  });
  const manualChecklist = new Map((prep?.checklist ?? []).map(({ text, done }) => [text, done]));
  const rows = [
    ["Company", [plain(details.company)]],
    ["Role", [plain(details.role)]],
    ["Process", [
      ...sourced("interview"),
      ...(details.noticeProcess ? details.noticeProcess.split("\n").filter(Boolean).map((line) => plain("From notice · " + line)) : []),
      ...(details.deadline ? [plain("Apply by " + formatDate(details.deadline))] : []),
      ...(details.interviewDate ? [plain("Interview on " + formatDate(details.interviewDate))] : []),
    ]],
    ["Assessment", [...sourced("assessment"), ...sourced("previous_questions", "Past question")]],
    ["Eligibility", details.noticeEligibility?.split("\n").filter(Boolean).map((line) => plain("From notice · " + line)) ?? []],
    ["Study today", sourced("today")],
    ["JD priorities", sourced("jd_topics")],
    ["DSA topics", sourced("dsa")],
    ["Core subjects", sourced("core")],
    ["Networking", sourced("networking")],
    ["Projects", sourced("projects")],
    ["My topics", prep?.topics?.split("\n").map((text) => text.trim()).filter(Boolean).map(plain) ?? []],
  ];
  const researchedChecklist = sourced("checklist").map((item) => {
    const { text } = item;
    if (!manualChecklist.has(text)) return item;
    const state = manualChecklist.get(text) ? "Done · " : "To do · ";
    manualChecklist.delete(text);
    return { ...item, text: state + text };
  });
  const manual = Array.from(manualChecklist, ([text, done]) => plain((done ? "Done · " : "To do · ") + text));
  rows.push(["Checklist", [...manual, ...researchedChecklist]]);
  return {
    company: details.company, role: details.role, checkedAt: plan?.checkedAt,
    rows: rows.filter(([, bullets]) => bullets.length), sources, jdTopics: plan?.jdTopics ?? [],
  };
}

export function concisePrepPointer(text) {
  if (text.length <= 126) return text;
  const firstSentence = text.match(/^(.+?[.!?])\s+(?=[A-Z])/u)?.[1];
  if (firstSentence && firstSentence.length >= 45 && firstSentence.length <= 126) return firstSentence;
  const short = text.slice(0, 126);
  const boundary = short.lastIndexOf(" ");
  return short.slice(0, boundary > 70 ? boundary : 126) + "…";
}
export function prepPdfForApplication(entry) {
  const interviewDate = entry.rounds.find(({ name, outcome }) =>
    /\binterview\b/i.test(name) && ["Planned", "Scheduled"].includes(outcome)
  )?.date;
  return buildPrepDocument({ ...entry, interviewDate }, entry.research, entry.prep);
}
