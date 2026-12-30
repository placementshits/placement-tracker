import { notFound, redirect } from "next/navigation";
import { studentProfileId } from "@/features/leaderboard/application-ranking";
import { StudentDashboard } from "@/features/leaderboard/student-dashboard";
import { workspaceAccountId } from "@/lib/account-access";
import { readPostgresStudentApplications } from "@/lib/postgres-leaderboard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Student application dashboard | PlacementGo", robots: { index: false, follow: false } };

export default async function StudentPage({ params }: { params: Promise<{ student: string }> }) {
  if (!await workspaceAccountId()) redirect("/apply");
  const { student } = await params;
  if (!studentProfileId.test(student)) notFound();

  const profile = await readPostgresStudentApplications(student);
  if (!profile) notFound();
  return <StudentDashboard profile={profile} />;
}
