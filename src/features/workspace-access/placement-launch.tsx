import { useEffect, useRef, useState, type ReactNode } from "react";
import { InboxIcon } from "@/features/placement-inbox/inbox-nav";
import { PlacementIcon, type PlacementIconName } from "./placement-icons";
import styles from "./placement-launch.module.css";

export function PlacementTrail({ children }: { children: ReactNode }) {
  const trail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const line = trail.current;
    const hero = line?.parentElement;
    if (!line || !hero) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    function update() {
      frame = 0;
      if (!line || !hero) return;

      const { top, height } = hero.getBoundingClientRect();
      const travel = Math.max(1, height - Math.min(160, window.innerHeight * .24));
      const progress = Math.max(0, Math.min(1, -top / travel));
      line.style.setProperty("--progress", String(progress));
    }

    function schedule() {
      if (!motion.matches && !frame) frame = window.requestAnimationFrame(update);
    }

    schedule();
    motion.addEventListener("change", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      motion.removeEventListener("change", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return <div className={styles.trail} ref={trail} aria-hidden="true">
    <span className={styles.track}><span /></span>
    {children}
  </div>;
}

const destinations = [
  { target: "mail", icon: "mail" },
  { target: "dashboard", icon: "dashboard" },
  { target: "leaderboard", icon: "trophy" },
  { target: "kit", icon: "kit" },
] as const;

function LaunchIcon({ icon }: { icon: PlacementIconName | "mail" }) {
  return icon === "mail" ? <InboxIcon /> : <PlacementIcon name={icon} />;
}

function Backpack({ onStage }: { onStage?: boolean }) {
  return <span className={styles.pack} data-intro-from={onStage ? "brand" : undefined}>
    <span className={styles.handle} />
    <span className={styles.shell} />
    <span className={styles.opening} />
    <span className={styles.pocket}><b>PG</b></span>
    <span className={styles.zipper} />
  </span>;
}

function PlacementLaunch() {
  return <div className={styles.stage} aria-hidden="true">
    <div className={styles.orbit} />
    <div className={styles.burst} />
    <Backpack onStage />
    {destinations.map(({ target, icon }) => <span
      key={target}
      className={styles.launchTile}
      data-intro-from={target}
      data-icon={target}
    ><LaunchIcon icon={icon} /></span>)}
  </div>;
}

function visibleTarget(selector: string) {
  return [...document.querySelectorAll<HTMLElement>(selector)].find(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.width && bounds.height && bounds.bottom > 0 && bounds.top < window.innerHeight
      && getComputedStyle(element).visibility === "visible";
  });
}

export function PlacementIntroFlight() {
  const layer = useRef<HTMLDivElement>(null);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches || window.scrollY > 24) {
      setFinished(true);
      return;
    }
    const animations: Animation[] = [];
    const page = document.documentElement;
    const previousOverflow = page.style.overflow;
    const content = [...document.querySelectorAll<HTMLElement>(".page-shell > header, .page-shell > main, body footer")]
      .filter(element => !element.inert);
    page.style.overflow = "hidden";
    content.forEach(element => { element.inert = true; });
    let pageLoaded = document.readyState === "complete";
    let animationFinished = false;
    let locked = true;

    function unlock() {
      if (!locked) return;
      locked = false;
      page.style.overflow = previousOverflow;
      content.forEach(element => { element.inert = false; });
    }

    function reveal() {
      cancel();
      unlock();
      setFinished(true);
    }

    function onPageLoad() {
      pageLoaded = true;
      if (animationFinished) reveal();
    }

    function fly(target: string, delay: number, duration: number) {
      const source = visibleTarget('[data-intro-from="' + target + '"]');
      const destination = target === "brand" ? visibleTarget("#home-brand-mark")
        : visibleTarget('[data-intro-to="' + target + '"]') ?? visibleTarget('[data-intro-to="menu"]');
      const moving = layer.current?.querySelector<HTMLElement>('[data-intro-flight="' + target + '"]');
      if (!source || !destination || !moving) return;

      const start = source.getBoundingClientRect();
      const end = destination.getBoundingClientRect();
      const width = moving.offsetWidth;
      const height = moving.offsetHeight;
      const x = start.left + (start.width - width) / 2;
      const y = start.top + (start.height - height) / 2;
      const endX = end.left + (end.width - width) / 2;
      const endY = end.top + (end.height - height) / 2;
      const scale = Math.min(end.width / width, end.height / height);
      const transform = (left: number, top: number, size: number, angle: number) =>
        "translate(" + left + "px, " + top + "px) scale(" + size + ") rotate(" + angle + "deg)";

      animations.push(source.animate([{ opacity: 1 }, { opacity: 0 }], { delay, duration: 1, fill: "forwards" }));
      const flight = moving.animate([
        { transform: transform(x, y, 1, target === "brand" ? -5 : 0), opacity: 1 },
        { transform: transform(x + (endX - x) * .42, y + (endY - y) * .64 - 20, .7, -12), opacity: 1, offset: .48 },
        { transform: transform(endX, endY, scale, 0), opacity: 1, offset: .91 },
        { transform: transform(endX, endY, scale, 0), opacity: 0 },
      ], { delay, duration, easing: "cubic-bezier(.35,.05,.25,1)" });
      animations.push(flight);
      flight.onfinish = () => {
        animations.push(destination.animate([
          { scale: "1" }, { scale: "1.13" }, { scale: "1" },
        ], { duration: 240, easing: "ease-out" }));
      };
    }

    const timer = window.setTimeout(() => {
      if (motion.matches || document.hidden || window.scrollY > 24) return;
      destinations.forEach(({ target }, index) => fly(target, index * 65, 690));
      fly("brand", 145, 850);
    }, 1270);
    const revealTimer = window.setTimeout(() => {
      animationFinished = true;
      if (pageLoaded) reveal();
    }, 2500);
    const fallbackTimer = window.setTimeout(reveal, 8000);
    window.addEventListener("load", onPageLoad, { once: true });

    function cancel() {
      window.clearTimeout(timer);
      window.clearTimeout(revealTimer);
      window.clearTimeout(fallbackTimer);
      animations.forEach(animation => animation.cancel());
    }

    function respectMotionPreference() {
      if (motion.matches) reveal();
    }

    motion.addEventListener("change", respectMotionPreference);
    return () => {
      motion.removeEventListener("change", respectMotionPreference);
      window.removeEventListener("load", onPageLoad);
      cancel();
      unlock();
    };
  }, []);

  if (finished) return null;
  return <div ref={layer} className={styles.introOverlay} role="status" aria-label="Loading PlacementGo">
    <PlacementLaunch />
    {destinations.map(({ target, icon }) => <span
      key={target}
      className={styles.flight}
      data-intro-flight={target}
      aria-hidden="true"
    ><span className={styles.launchTile} data-icon={target}><LaunchIcon icon={icon} /></span></span>)}
    <span className={styles.flight} data-intro-flight="brand" aria-hidden="true"><Backpack /></span>
  </div>;
}
