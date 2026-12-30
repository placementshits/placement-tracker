export const statuses = ["Saved", "Form filling", "Applied", "Assessment", "Interview", "Offer", "Rejected"] as const;
export const activeStatuses = ["Applied", "Assessment", "Interview"] as const;
export const eligibilityOptions = ["Check requirements", "Eligible", "Not eligible"] as const;
export const roundOutcomes = ["Planned", "Scheduled", "Awaiting result", "Passed", "Failed", "Skipped"] as const;
export const profileFields = ["cgpa", "branch", "year", "activeBacklogs"] as const;
export const jobDescriptionLimit = 4000;

export const fieldNames = [
  "company", "role", "status", "source", "deadline", "nextAction", "actionDate",
  "eligibility", "cgpa", "branches", "backlogs", "acceptedBranches", "acceptedYears", "maxBacklogs",
  "noticeEligibility", "noticeProcess", "placementFormUrl", "jobDescription",
] as const;

export type StudentProfile = Partial<Record<(typeof profileFields)[number], string>>;
export type EligibilityCriteria = Partial<Pick<ApplicationFields,
  "cgpa" | "branches" | "backlogs" | "acceptedBranches" | "acceptedYears" | "maxBacklogs">>;
type ApplicationFields = Record<(typeof fieldNames)[number], string>;

export interface PlacementRound {
  name: string;
  date?: string;
  outcome: (typeof roundOutcomes)[number];
  notes?: string;
}

export interface InterviewPrep {
  topics: string;
  checklist: { text: string; done: boolean }[];
}

export interface ResearchPlan {
  checkedAt: string;
  context: string;
  jdTopics?: string[];
  items: {
    category: string;
    evidence: "official" | "candidate_report" | "recommendation" | "unconfirmed";
    text: string;
    sources: { title: string; url: string }[];
  }[];
}

export interface Application extends Partial<ApplicationFields> {
  id: string;
  company: string;
  role: string;
  rounds: PlacementRound[];
  actionDone?: boolean;
  mailImportedAt?: string;
  prep?: InterviewPrep;
  research?: ResearchPlan | null;
}
