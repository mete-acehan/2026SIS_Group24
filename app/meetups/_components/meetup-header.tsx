import Link from "next/link";

export function MeetupHeader() {
  return (
    <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-8 py-4 dark:border-zinc-800 dark:bg-black">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
            <circle cx="6" cy="6" r="2" />
            <circle cx="18" cy="6" r="2" />
            <circle cx="6" cy="18" r="2" />
            <circle cx="18" cy="18" r="2" />
          </svg>
        </span>
        <span className="text-lg font-semibold tracking-wide text-zinc-900 dark:text-zinc-50">
          CONVENE
        </span>
      </div>
      <div className="flex items-center gap-6">
        <Link
          href="/"
          className="text-sm text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          ← Back
        </Link>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
          AC
        </span>
      </div>
    </header>
  );
}
