export function postgresConfig(value = process.env.PLACEMENTGO_POSTGRES_URL) {
  const url = URL.parse(value?.trim() ?? "");
  if (!url || !["postgres:", "postgresql:"].includes(url.protocol)) return null;
  if (!url.hostname || !url.username || !url.password || url.pathname.length < 2) return null;

  const host = url.hostname.replace(/^\[|\]$/g, "");
  const local = ["127.0.0.1", "localhost", "::1"].includes(host);
  if (local && process.env.VERCEL === "1") return null;

  try {
    return {
      host,
      port: url.port ? Number(url.port) : 5432,
      database: decodeURIComponent(url.pathname.slice(1)),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      ssl: local ? false : { rejectUnauthorized: true },
      enableChannelBinding: !local,
    };
  } catch {
    return null;
  }
}
