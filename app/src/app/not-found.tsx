import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card fade-in mx-auto mt-10 max-w-md p-8 text-center sm:p-10">
      <div className="bg-glow mx-auto mb-4 grid size-12 place-items-center rounded-2xl text-lg font-extrabold text-white shadow-sm" aria-hidden>
        ?
      </div>
      <h1 className="text-xl font-bold">Not found</h1>
      <p className="text-muted mt-1 text-sm">
        We couldn’t find that page. It may have been removed from the scraped data.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/" className="btn btn-primary">
          Back home
        </Link>
        <Link href="/queue" className="btn btn-secondary">
          To reach out
        </Link>
      </div>
    </div>
  );
}
