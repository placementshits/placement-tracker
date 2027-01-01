import { z } from "zod";
import { safePlacementFormUrl } from "@/features/placement-inbox/placement-email";
import { eligibilityOptions, fieldNames, jobDescriptionLimit, roundOutcomes, statuses } from "@/features/applications/models";

const date = z.union([z.literal(""), z.iso.date()]);
const sourceUrl = z.url({ protocol: /^https?$/ });
const limited = z.string().max(1200);
const fields = Object.fromEntries(fieldNames.map((field) => [field, limited.optional()]));
export const workspaceApplicationLimit = 500;
export const workspaceApplicationSchema = z.object({
  ...fields,
  jobDescription: z.string().max(jobDescriptionLimit).optional(),
  placementFormUrl: limited.refine((value) => !value || Boolean(safePlacementFormUrl(value))).optional(),
  id: z.string().min(1).max(120),
  company: z.string().trim().min(1).max(100),
  role: z.string().trim().min(1).max(120),
  deadline: date.optional(), actionDate: date.optional(), actionDone: z.boolean().optional(),
  mailImportedAt: z.iso.datetime().optional(),
  status: z.enum(statuses).optional(), eligibility: z.enum(eligibilityOptions).optional(),
  rounds: z.array(z.object({ name: z.string().trim().min(1).max(160), date: date.optional(), outcome: z.enum(roundOutcomes), notes: limited.optional() })).max(100),
  prep: z.object({ topics: z.string().max(3000), checklist: z.array(z.object({ text: limited, done: z.boolean() })).max(150) }).optional(),
  research: z.object({
    checkedAt: limited, context: z.string().max(14000),
    jdTopics: z.array(z.string().max(80)).max(10).optional(),
    items: z.array(z.object({
      category: limited, evidence: z.enum(["official", "candidate_report", "recommendation", "unconfirmed"]),
      text: z.string().max(4000), sources: z.array(z.object({ title: limited, url: sourceUrl.max(2500) })).max(20),
    })).max(40),
  }).nullable().optional(),
});

export const workspaceSchema = z.strictObject({
  revision: z.int().min(0).max(2_147_483_646),
  applications: z.array(workspaceApplicationSchema).max(workspaceApplicationLimit).refine((entries) => new Set(entries.map((item) => item.id)).size === entries.length),
  profile: z.object({ cgpa: limited.optional(), branch: limited.optional(), year: limited.optional(), activeBacklogs: limited.optional() }),
});
