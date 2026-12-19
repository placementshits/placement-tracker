import { dateKey } from "../../lib/dates";

export function sampleApplications() {
  const defaults = { deadline: "", nextAction: "", cgpa: "", branches: "", backlogs: "", rounds: [] };
  const samples = [
    { company: "Infosys", role: "Systems Engineer Trainee", source: "Campus", status: "Saved",
      eligibility: "Check requirements", deadline: dateKey(3), nextAction: "Confirm branch eligibility", cgpa: "7.0 / 10" },
    { company: "Deloitte", role: "Analyst", source: "Campus", status: "Assessment",
      eligibility: "Eligible", branches: "CSE and IT, 2027 batch", backlogs: "No active backlogs",
      acceptedBranches: "CSE, IT", acceptedYears: "2027", maxBacklogs: "0",
      rounds: [{ name: "Online assessment", date: dateKey(5), outcome: "Scheduled", notes: "Review aptitude questions." }] },
    { company: "Zoho", role: "Software Developer Intern", source: "Off-campus", status: "Interview",
      eligibility: "Eligible", rounds: [
        { name: "Coding assessment", date: dateKey(-4), outcome: "Passed", notes: "" },
        { name: "Technical interview", date: dateKey(6), outcome: "Scheduled", notes: "Prepare a walkthrough of my final-year project." },
      ] },
  ];
  return samples.map((sample) => ({ ...defaults, ...sample, id: crypto.randomUUID() }));
}
