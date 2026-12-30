import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { clerkConfigured, trackerOrigin } from "@/lib/storage-mode";

export function proxy(request: NextRequest, event: NextFetchEvent) {
  const origin = trackerOrigin();
  if (!origin || !clerkConfigured()) return NextResponse.next();
  return clerkMiddleware({ authorizedParties: [origin] })(request, event);
}

export const config = { matcher: [
  "/", "/apply", "/login/:path*", "/dashboard", "/leaderboard/:path*", "/placement-inbox", "/placement-kit",
  "/data-and-privacy", "/usage-guidelines", "/api/placement-inbox", "/api/research", "/api/leaderboard",
  "/api/workspace/:path*", "/__clerk/:path*",
] };
