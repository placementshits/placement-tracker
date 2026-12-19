import { profileFields, type EligibilityCriteria, type StudentProfile } from "../applications/models";

export function eligibilityCheck(entry: EligibilityCriteria, student: StudentProfile) {
  const hasProfile = profileFields.some((field) => student[field]);
  if (!hasProfile) {
    return { label: "", reasons: ["Fill in My profile to check your eligibility."] };
  }

  const failed: string[] = [];
  const review: string[] = [];
  let ruleCount = 0;
  function compare(rule: unknown, profileValue: string | undefined, passes: boolean, missing: string, mismatch: string) {
    if (!rule) return;
    ruleCount++;
    if (!profileValue) review.push(missing);
    else if (!passes) failed.push(mismatch);
  }

  const cgpa = entry.cgpa?.match(/^(\d+(?:\.\d+)?)(?:\s*\/\s*10)?$/);
  const hasCgpaRule = !!cgpa && Number(cgpa[1]) <= 10;
  if (entry.cgpa && !hasCgpaRule) review.push("Confirm the CGPA requirement.");
  compare(hasCgpaRule, student.cgpa, Number(student.cgpa) >= Number(cgpa?.[1]),
    "Add your CGPA.", "Your CGPA is below " + cgpa?.[1] + ".");

  const list = (value: string | undefined) => (value ?? "").split(",").map((item) => item.trim().toUpperCase()).filter(Boolean);
  const branches = list(entry.acceptedBranches);
  const years = list(entry.acceptedYears);
  if (entry.branches && (!branches.length || !years.length)) review.push("Review the branch or batch notes.");
  compare(branches.length, student.branch, branches.includes(student.branch?.toUpperCase() ?? ""),
    "Add your branch code.", "Your branch code is outside the accepted list.");
  compare(years.length, student.year, years.includes(student.year ?? ""),
    "Add your graduation year.", "Your graduation year is outside the accepted list.");

  const backlogLimit = entry.maxBacklogs || (/^no active backlogs\.?$/i.test(entry.backlogs ?? "") ? "0" : "");
  if (entry.backlogs && !backlogLimit) review.push("Review the backlog rules.");
  compare(backlogLimit, student.activeBacklogs, Number(student.activeBacklogs) <= Number(backlogLimit),
    "Add your active backlog count.", "Your active backlog count exceeds " + backlogLimit + ".");

  if (failed.length) return { label: "Not eligible", tone: "bad", reasons: failed.concat(review) };
  if (review.length) return { label: "Check requirements", tone: "warn", reasons: review };
  if (!ruleCount) return { label: "", reasons: ["Add the company’s rules to check eligibility."] };
  return { label: "Meets listed rules", tone: "good", reasons: ["Your profile meets the rules entered here."] };
}
