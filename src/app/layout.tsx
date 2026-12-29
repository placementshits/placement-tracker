import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/storage-mode";
import "./globals.css";

export const metadata: Metadata = {
  title: "PlacementGo",
  description: "Find campus hiring opportunities, track your applications, and prepare for interviews.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{clerkConfigured() ? <ClerkProvider signInUrl="/login"
    signInForceRedirectUrl="/apply" signUpForceRedirectUrl="/apply">{children}</ClerkProvider> : children}</body></html>;
}
