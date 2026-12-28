"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "./placement-inbox.module.css";

export function GmailConnectAlert({ configured }: { configured: boolean }) {
  const [connected, setConnected] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/placement-inbox?action=status", {
      method: "POST", cache: "no-store", signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!controller.signal.aborted) setConnected(Boolean(data.provider));
    }).catch(() => { if (!controller.signal.aborted) setConnected(false); });
    return () => controller.abort();
  }, []);

  if (connected !== false) return null;

  return <section className={styles.connectAlert} aria-labelledby="gmail-prompt-title">
    <span className={styles.mailIcon} aria-hidden="true">✉</span>
    <div>
      <h2 id="gmail-prompt-title">Connect your college Gmail</h2>
      <p>{configured
        ? "Review new placement notices and form deadlines in your tracker. Gmail access is read-only."
        : "Gmail connection needs setup. Paste a college email to pull in hiring details and form deadlines."}</p>
    </div>
    <Link className={configured ? "primary" : "secondary"} href={configured ? "/placement-inbox#connect-inbox" : "/placement-inbox#paste-inbox"}>
      {configured ? "Connect college Gmail" : "Paste a college email"}
    </Link>
  </section>;
}
