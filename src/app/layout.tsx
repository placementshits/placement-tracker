import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkConfigured, workspaceBackend } from "@/lib/storage-mode";
import { SiteFooter } from "@/features/site/site-chrome";
import { SiteNavigation } from "@/features/site/site-navigation";
import "@fontsource-variable/outfit";
import "./globals.css";

export const metadata: Metadata = {
  title: "PlacementGo",
  description: "Find campus hiring opportunities, track your applications, and prepare for interviews.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const clerkReady = clerkConfigured();
  const page = <><SiteNavigation clerkReady={clerkReady} storage={workspaceBackend()} />{children}</>;

  return <html lang="en">
    <body>
      <div className="page-shell">{clerkReady ? <ClerkProvider signInUrl="/login"
        signInForceRedirectUrl="/apply" signUpForceRedirectUrl="/apply" appearance={{ variables: {
          colorBackground: "var(--surface)",
          colorForeground: "var(--ink)",
          colorPrimary: "var(--primary-fill)",
          colorPrimaryForeground: "var(--primary-text)",
          fontFamily: "var(--font-placementgo)",
          colorMutedForeground: "var(--muted)",
          colorInput: "var(--surface)",
          colorInputForeground: "var(--ink)",
          colorBorder: "var(--border)",
        } }}>{page}</ClerkProvider> : page}</div>
      <SiteFooter />
    </body>
  </html>;
}
