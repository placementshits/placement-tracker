import { PlacementGo } from "@/features/workspace-access/placement-go";
import { pageAccount } from "@/lib/account-access";

export default async function Home() {
  return <PlacementGo screen="home" {...await pageAccount()} />;
}
