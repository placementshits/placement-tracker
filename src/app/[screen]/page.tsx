import { notFound } from "next/navigation";
import { CampusTrack } from "@/features/workspace-access/campus-track";

export default async function ScreenPage({ params }: { params: Promise<{ screen: string }> }) {
  const { screen } = await params;
  if (screen !== "apply" && screen !== "login" && screen !== "dashboard" && screen !== "leaderboard") notFound();
  return <CampusTrack screen={screen} />;
}
