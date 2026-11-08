"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { Spring, SPRINGS } from "@/client/spring";

const NAV = [
  { href: "/dashboard", label: "Dashboard", match: ["/dashboard", "/resumes"] },
  { href: "/profiles", label: "Profiles", match: ["/profiles"] },
  { href: "/builder", label: "Builder", match: ["/builder"] },
  { href: "/match/new", label: "New match", match: ["/match"] },
  { href: "/openings", label: "Openings", match: ["/openings"] },
  { href: "/tracker", label: "Tracker", match: ["/tracker"] },
  { href: "/compare", label: "Compare", match: ["/compare"] },
] as const;

function activeIndex(path: string): number {
  return NAV.findIndex((n) => n.match.some((m) => path === m || path.startsWith(`${m}/`)));
}

/** Main navigation. The ink underline springs to the current page; on phones the strip scrolls. */
export function NavTabs() {
  const path = usePathname();
  const active = activeIndex(path);
  const navRef = useRef<HTMLElement>(null);
  const inkRef = useRef<HTMLSpanElement>(null);
  const springRef = useRef<Spring | null>(null);
  const placedRef = useRef(false);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const ink = inkRef.current;
    if (!nav || !ink) return;
    if (!springRef.current)
      springRef.current = new Spring([0, 1], SPRINGS.ui, ([x = 0, w = 1]) => {
        ink.style.transform = `translateX(${x}px) scaleX(${w})`;
      });
    const spring = springRef.current;
    const place = (instant: boolean) => {
      const link = nav.querySelectorAll("a")[active];
      ink.style.opacity = link ? "1" : "0";
      if (!link) return;
      const target = [link.offsetLeft + 12, Math.max(link.offsetWidth - 24, 1)];
      if (instant) spring.jump(target);
      else spring.to(target);
      link.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    place(!placedRef.current);
    placedRef.current = true;
    const onResize = () => place(true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [active]);

  return (
    <nav ref={navRef} className="tabs" aria-label="Main">
      {NAV.map((n, i) => (
        <Link key={n.href} href={n.href} aria-current={i === active ? "page" : undefined}>
          {n.label}
        </Link>
      ))}
      <span ref={inkRef} className="tab-ink" aria-hidden="true" />
    </nav>
  );
}
