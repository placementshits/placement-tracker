import { ApplicationDialog } from "@/features/applications/application-dialog";
import { Dashboard } from "@/features/applications/dashboard";
import { TrackerRuntime } from "@/features/applications/tracker-runtime";
import { ProfileDialog } from "@/features/student-profile/profile-dialog";

export default function Home() {
  return (
    <>
      <Dashboard />
      <ApplicationDialog />
      <ProfileDialog />
      <TrackerRuntime />
    </>
  );
}
