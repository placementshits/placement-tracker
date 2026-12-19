import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/storage-mode";
import "./globals.css";

export const metadata: Metadata = {
  title: "Placement Tracker",
  description: "Track campus applications, deadlines, and interview preparation.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{clerkConfigured() ? <ClerkProvider signInUrl="/login"
    signInForceRedirectUrl="/apply" signUpForceRedirectUrl="/apply">{children}</ClerkProvider> : children}</body></html>;
}
