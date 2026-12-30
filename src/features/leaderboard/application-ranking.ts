import { activeStatuses } from "@/features/applications/models";

export const countedStatuses = [...activeStatuses, "Offer", "Rejected"] as const;
export const rankingPageSize = 25;
export const studentProfileId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RankedStudent {
  id: string;
  name: string;
  applied: number;
  rank: number;
  own: boolean;
}

export interface ApplicationLeaderboard {
  students: RankedStudent[];
  total: number;
  me: RankedStudent | null;
}

export interface StudentApplicationProfile {
  name: string;
  rank: number;
  applied: number;
  appliedToday: number;
  currentStreak: number;
  undated: number;
  companies: { name: string; count: number; today: number; latest: string | null }[];
  activity: { day: string; count: number }[];
}
