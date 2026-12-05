"use client";

export function ThemeToggle() {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {}
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle dark mode"
      className="border-soft grid size-9 place-items-center rounded-full border bg-[var(--card)] transition hover:border-violet-300 hover:shadow-sm dark:hover:border-violet-500/40"
    >
      {/* Both icons render; CSS shows the right one, so no hydration mismatch. */}
      <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current dark:hidden" strokeWidth={2} strokeLinecap="round" aria-hidden>
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
      <svg viewBox="0 0 24 24" className="hidden size-4 fill-none stroke-current dark:block" strokeWidth={2} strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4" />
      </svg>
    </button>
  );
}
