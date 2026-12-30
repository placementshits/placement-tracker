import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PlacementGo } from "@/features/workspace-access/placement-go";
import { pageAccount } from "@/lib/account-access";

type LoginParams = Promise<{ next?: string | string[] }>;

async function Login({ searchParams }: { searchParams: LoginParams }) {
  const [account, query] = await Promise.all([pageAccount(), searchParams]);
  const loginReturn = query.next === "apply" ? "/apply" : "/dashboard";
  if (account.accountId) redirect(loginReturn);
  return <PlacementGo screen="login" loginReturn={loginReturn} {...account} />;
}

export default function LoginPage({ searchParams }: { searchParams: LoginParams }) {
  return <Suspense fallback={<main><p role="status">Opening sign-in…</p></main>}><Login searchParams={searchParams} /></Suspense>;
}
