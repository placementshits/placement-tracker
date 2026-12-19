import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CampusTrack } from "@/features/workspace-access/campus-track";
import { pageAccount } from "@/lib/account-access";

async function Login() {
  const account = await pageAccount();
  if (account.accountId) redirect("/apply");
  return <CampusTrack screen="login" {...account} />;
}

export default function LoginPage() {
  return <Suspense fallback={<main><p role="status">Opening sign-in…</p></main>}><Login /></Suspense>;
}
