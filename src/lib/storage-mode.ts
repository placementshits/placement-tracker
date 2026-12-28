export function trackerOrigin() {
  const url = URL.parse(process.env.APP_ORIGIN ?? "http://localhost:8765");
  return url && url.href === `${url.origin}/` && (url.protocol === "https:" ||
    (url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))) ? url.origin : null;
}

export function clerkConfigured() {
  const publicKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
  const secretKey = process.env.CLERK_SECRET_KEY?.trim();
  return Boolean(trackerOrigin() && ((publicKey?.startsWith("pk_test_") && secretKey?.startsWith("sk_test_")) ||
    (publicKey?.startsWith("pk_live_") && secretKey?.startsWith("sk_live_"))));
}

export function sqliteTrackingEnabled() {
  return process.env.CAMPUS_ENABLE_SQLITE === "1";
}

export type WorkspaceStorage = "browser" | "sqlite";

export function workspaceBackend(): WorkspaceStorage {
  return sqliteTrackingEnabled() ? "sqlite" : "browser";
}
