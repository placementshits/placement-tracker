"use client";

import { SignOutButton, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { InboxNavLink, useInboxCount } from "@/features/placement-inbox/inbox-nav";
import { PlacementIcon, type PlacementIconName } from "@/features/workspace-access/placement-icons";
import type { WorkspaceStorage } from "@/lib/workspace-storage";
import { BrandLink } from "./site-chrome";
import styles from "./site-navigation.module.css";

export function SiteNavigation({ clerkReady, storage }: { clerkReady: boolean; storage: WorkspaceStorage }) {
  return clerkReady ? <SignedInNavigation storage={storage} />
    : <Navigation accountId={null} accountName="" storage={storage} />;
}

function SignedInNavigation({ storage }: { storage: WorkspaceStorage }) {
  const { user } = useUser();
  return <Navigation accountId={user?.id ?? null} accountName={user?.fullName ?? ""} storage={storage} />;
}

function Navigation({ accountId, accountName, storage }: {
  accountId: string | null;
  accountName: string;
  storage: WorkspaceStorage;
}) {
  const pathname = usePathname();
  const inboxCount = useInboxCount(accountId, storage);
  const name = accountName || "My account";
  const home = pathname === "/";
  const inboxCurrent = pathname === "/placement-inbox";
  const links: { href: string; label: string; icon: PlacementIconName; target: string }[] = [
    { href: accountId ? "/dashboard" : "/apply", label: accountId ? "Dashboard" : "Start Tracking", icon: "dashboard", target: "dashboard" },
    ...(accountId ? [{ href: "/leaderboard", label: "Leaderboard", icon: "trophy" as const, target: "leaderboard" }] : []),
    { href: "/placement-kit", label: "Placement Kit", icon: "kit", target: "kit" },
  ];

  function navigationLinks(closeMenu?: () => void) {
    return <>
      {links.map(({ href, label, icon, target }) => <Link key={href} href={href} onClick={closeMenu}
        aria-current={pathname === href ? "page" : undefined}>
        <span className={styles.icon} data-intro-to={home ? target : undefined}><PlacementIcon name={icon} /></span>
        {label}
      </Link>)}
      <InboxNavLink count={inboxCount} current={inboxCurrent} introTarget={home && !closeMenu} onClick={closeMenu} />
    </>;
  }

  return <header className="topbar">
    <div className="topbar-inner">
      <BrandLink markId={home ? "home-brand-mark" : undefined} />
      <nav className={styles.desktop} aria-label="Main navigation">
        {navigationLinks()}
        {accountId && <div className={styles.account}>
          <span className={styles.accountName} title={name}>{name}</span>
          <SignOutButton redirectUrl="/"><button type="button" className={styles.signOut}>Sign out</button></SignOutButton>
        </div>}
      </nav>
      <MobileNavigation key={pathname} count={inboxCount} current={inboxCurrent} home={home}>
        {closeMenu => <>
          {accountId && <span className={styles.accountName} title={name}>{name}</span>}
          {navigationLinks(closeMenu)}
          {accountId && <SignOutButton redirectUrl="/"><button type="button" className={styles.signOut}>Sign out</button></SignOutButton>}
        </>}
      </MobileNavigation>
    </div>
  </header>;
}

function MobileNavigation({ count, current, home, children }: {
  count: number;
  current: boolean;
  home: boolean;
  children: (closeMenu: () => void) => ReactNode;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  function closeMenu() {
    if (menu.current) menu.current.open = false;
  }

  return <div className={styles.mobile}>
    <InboxNavLink count={count} compact current={current} introTarget={home} onClick={closeMenu} />
    <details ref={menu} onKeyDown={event => {
      if (event.key === "Escape" && menu.current?.open) {
        closeMenu();
        summary.current?.focus();
      }
    }}>
      <summary ref={summary}>
        <span className={styles.menuIcon} data-intro-to={home ? "menu" : undefined} aria-hidden="true" /> Menu
      </summary>
      <nav aria-label="Main navigation" className={styles.menuLinks}>{children(closeMenu)}</nav>
    </details>
  </div>;
}
