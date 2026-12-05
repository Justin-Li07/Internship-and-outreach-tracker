"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { SyncButton } from "./sync-button";
import { ThemeToggle } from "./theme-toggle";

const LINKS = [
  { href: "/", label: "Home", icon: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/queue", label: "To reach out", short: "Queue", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/today", label: "Today", icon: "M8 3v3m8-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" },
] as const;

type IsActive = (href: string) => boolean;
const activeFor =
  (path: string | null): IsActive =>
  (href) =>
    path != null && (href === "/" ? path === "/" || path.startsWith("/companies") || path.startsWith("/cities") || path.startsWith("/roles") : path.startsWith(href));

/** Reading the URL needs a Suspense boundary; the fallback is the same nav without a highlight. */
function WithActive({ render }: { render: (isActive: IsActive) => React.ReactNode }) {
  return <Suspense fallback={render(activeFor(null))}><Active render={render} /></Suspense>;
}
function Active({ render }: { render: (isActive: IsActive) => React.ReactNode }) {
  return render(activeFor(usePathname()));
}

export function Logo() {
  return (
    <Link href="/" aria-label="InternSync home" className="group -ml-1 flex items-center gap-2 rounded-xl p-1 font-bold tracking-tight">
      <span className="bg-glow grid size-8 place-items-center rounded-xl shadow-[0_4px_14px_-4px_rgba(167,123,255,0.6)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:rotate-180">
        {/* Two arrows chasing each other: "sync". */}
        <svg viewBox="0 0 24 24" className="size-4.5 fill-none stroke-white" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M19.5 9A8 8 0 0 0 5.2 7.2L4 8.5M4 4v4.5h4.5" />
          <path d="M4.5 15a8 8 0 0 0 14.3 1.8l1.2-1.3M20 20v-4.5h-4.5" />
        </svg>
      </span>
      <span className="text-lg">
        Intern<span className="text-glow-animated">Sync</span>
      </span>
    </Link>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-30 bg-[var(--bg)]/70 backdrop-blur-xl backdrop-saturate-150">
      <div className="header-line" aria-hidden />
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 sm:flex">
          <WithActive render={(isActive) => LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={`inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors ${
                isActive(l.href)
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                  : "text-muted hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/5 dark:hover:text-white"
              }`}
            >
              {l.label}
            </Link>
          ))} />
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <SyncButton />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function MobileNav() {
  return (
    <nav
      aria-label="Main"
      className="border-soft fixed inset-x-0 bottom-0 z-30 border-t bg-[var(--bg)]/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden"
    >
      <div className="grid grid-cols-3">
        <WithActive render={(isActive) => LINKS.map((l) => {
          const active = isActive(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
                active ? "text-zinc-900 dark:text-white" : "text-muted"
              }`}
            >
              <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${active ? "bg-violet-100 dark:bg-violet-500/20" : ""}`}>
                <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={l.icon} />
                </svg>
              </span>
              {"short" in l ? l.short : l.label}
            </Link>
          );
        })} />
      </div>
    </nav>
  );
}
