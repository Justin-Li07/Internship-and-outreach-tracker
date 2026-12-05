import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto mt-10 max-w-md p-10 text-center">
      <div className="bg-glow mx-auto mb-4 size-12 rounded-2xl" />
      <h1 className="text-xl font-bold">Not found</h1>
      <p className="text-muted mt-1 text-sm">It may have been removed from the scraped data.</p>
      <Link
        href="/"
        className="mt-5 inline-flex h-9 items-center rounded-full bg-zinc-900 px-4 text-sm font-semibold text-white dark:bg-white dark:text-zinc-900"
      >
        Back home
      </Link>
    </div>
  );
}
