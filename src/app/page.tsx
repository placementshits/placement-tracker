import { CampusTrack } from "@/features/workspace-access/campus-track";
import { pageAccount } from "@/lib/account-access";

export default async function Home() {
  return <CampusTrack screen="home" {...await pageAccount()} />;
}
