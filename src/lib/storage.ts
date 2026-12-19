import { profileFields, type Application, type StudentProfile } from "@/features/applications/models";

const APPLICATIONS_KEY = "placement-tracker.applications.v1";
const PROFILE_KEY = "placement-tracker.profile.v1";

function isApplication(value: unknown): value is Application {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<Application>;
  return typeof candidate.id === "string" &&
    typeof candidate.company === "string" &&
    typeof candidate.role === "string" &&
    Array.isArray(candidate.rounds);
}

export const browserStorage = {
  loadApplications(): Application[] {
    const saved: unknown = JSON.parse(window.localStorage.getItem(APPLICATIONS_KEY) ?? "[]");
    if (!Array.isArray(saved) || !saved.every(isApplication)) throw new Error("Invalid saved applications.");
    return saved;
  },

  saveApplications(applications: Application[]) {
    window.localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(applications));
  },

  loadProfile(): StudentProfile {
    const saved = JSON.parse(window.localStorage.getItem(PROFILE_KEY) ?? "{}") as StudentProfile | null;
    return Object.fromEntries(profileFields.map((field) => [
      field, typeof saved?.[field] === "string" ? saved[field] : "",
    ]));
  },

  saveProfile(profile: StudentProfile) {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  },
};
