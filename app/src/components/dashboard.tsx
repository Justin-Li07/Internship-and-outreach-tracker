import Link from "next/link";
import { getDashboard } from "@/lib/views";
import { STATUS_LABEL, STATUSES, type Status } from "@/lib/outreach/status";
import { GoalEditor } from "./goal-editor";
import { CountUp } from "./motion";

const DOT: Record<Status, string> = {
  not_contacted: "bg-zinc-300 dark:bg-zinc-600",
  contacted: "bg-sky-400",
  replied: "bg-violet-400",
  call_booked: "bg-fuchsia-400",
  interview: "bg-amber-400",
  offer: "bg-emerald-400",
  rejected: "bg-rose-400",
  ghosted: "bg-stone-400",
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export async function Dashboard() {
  const { stats, goal, dueCount } = await getDashboard();
  const pct = Math.min(100, Math.round((stats.contacted / goal) * 100));
  const replyRate = stats.replyRate == null ? "—" : `${Math.round(stats.replyRate * 100)}%`;

  return (
    <section className="space-y-4">
      {/* Hero: goal + progress */}
      <div className="card rise relative overflow-hidden rounded-4xl p-6 sm:p-8">
        <div className="hero-blobs" aria-hidden />
        <div className="relative">
          <p className="text-muted text-sm font-medium">
            {greeting()} <span aria-hidden>👋</span>
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
            <CountUp value={stats.contacted} />
            <span className="text-muted font-bold"> / </span>
            <GoalEditor goal={goal} />
            <span className="text-muted ml-2 text-lg font-semibold sm:text-xl">people reached</span>
          </h1>

          <div
            className="mt-5 h-3.5 w-full overflow-hidden rounded-full bg-zinc-900/5 dark:bg-white/10"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progress toward goal"
            aria-valuetext={`${stats.contacted} of ${goal} people reached`}
          >
            <div
              className="bg-glow progress-fill h-full rounded-full shadow-[0_0_20px_rgba(167,123,255,0.45)] transition-[width] duration-700 ease-out"
              style={{ width: `${Math.max(pct, stats.contacted > 0 ? 3 : 0)}%` }}
            />
          </div>
          <div className="text-muted mt-2 flex flex-wrap justify-between gap-2 text-sm">
            <span>{pct >= 100 ? "Goal reached! Raise the bar? ✨" : `${pct}% of your goal`}</span>
            {dueCount > 0 ? (
              <Link href="/today" className="font-semibold text-violet-700 hover:underline dark:text-violet-300">
                {dueCount} follow-up{dueCount === 1 ? "" : "s"} due →
              </Link>
            ) : (
              <span>No follow-ups due</span>
            )}
          </div>
        </div>
      </div>

      {/* Key numbers */}
      <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Reply rate" value={replyRate} hint={`${stats.replied} of ${stats.contacted} replied`} />
        <Stat label="Sent this week" value={stats.week.sent} hint="since Monday" />
        <Stat label="Replies this week" value={stats.week.replies} hint="since Monday" />
        <Stat label="To reach out" value={stats.byStatus.not_contacted} hint="not contacted yet" href="/queue" />
      </div>

      {/* Status breakdown */}
      <div className="card rise p-4 sm:p-5" style={{ ["--delay" as string]: "320ms" }}>
        <h2 className="text-muted mb-3 text-xs font-semibold tracking-wide uppercase">By status</h2>
        <div className="flex flex-wrap gap-x-5 gap-y-2.5">
          {STATUSES.filter((s) => s !== "not_contacted").map((s) => (
            <div key={s} className="flex items-center gap-2 text-sm">
              <span className={`size-2.5 rounded-full ${DOT[s]}`} aria-hidden />
              <span className="text-muted">{STATUS_LABEL[s]}</span>
              <span className="font-semibold tabular-nums">{stats.byStatus[s]}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value, hint, href }: { label: string; value: string | number; hint: string; href?: string }) {
  const body = (
    <>
      <p className="text-muted text-xs font-semibold tracking-wide uppercase">{label}</p>
      <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">
        <CountUp value={value} />
      </p>
      <p className="text-muted mt-0.5 text-xs">
        {hint}
        {href && (
          <span className="ml-1 inline-block transition-transform group-hover:translate-x-0.5" aria-hidden>
            →
          </span>
        )}
      </p>
    </>
  );
  return href ? (
    <Link href={href} className="card card-hover group block p-4">
      {body}
    </Link>
  ) : (
    <div className="card card-hover p-4">{body}</div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading dashboard">
      <div className="card h-44 animate-pulse rounded-4xl" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card h-24 animate-pulse" />
        ))}
      </div>
      <div className="card h-[88px] animate-pulse" />
    </div>
  );
}
