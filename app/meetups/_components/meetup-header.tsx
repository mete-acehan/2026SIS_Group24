import Link from "next/link";

const FLOW_STEPS = ["Availability", "Location & Transport", "Preferences"];

type MeetupHeaderProps = {
  backHref?: string;
  flowStep?: 1 | 2 | 3;
};

export function MeetupHeader({ backHref = "/", flowStep }: MeetupHeaderProps) {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
      <Link href="/" className="flex items-center gap-2" aria-label="CONVENE dashboard">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
            <circle cx="6" cy="6" r="2" />
            <circle cx="18" cy="6" r="2" />
            <circle cx="6" cy="18" r="2" />
            <circle cx="18" cy="18" r="2" />
          </svg>
        </span>
        <span className="text-lg font-semibold tracking-wide text-zinc-900">
          CONVENE
        </span>
      </Link>
      <div className="flex items-center gap-6">
        <Link
          href={backHref}
          className="text-sm text-zinc-500 hover:text-zinc-700"
        >
          ← Back
        </Link>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-700">
          AC
        </span>
      </div>
      </div>
      {flowStep ? (
        <nav aria-label="Member submission progress" className="border-t border-zinc-100 bg-white">
          <ol className="mx-auto grid w-full max-w-3xl grid-cols-3 px-5 sm:px-8">
            {FLOW_STEPS.map((label, index) => {
              const step = index + 1;
              const active = step === flowStep;
              const complete = step < flowStep;
              return (
                <li
                  key={label}
                  aria-current={active ? "step" : undefined}
                  className={`border-b-2 px-2 py-3 text-center text-xs font-medium sm:text-sm ${
                    active
                      ? "border-blue-600 text-blue-700"
                      : complete
                        ? "border-blue-200 text-blue-600"
                        : "border-transparent text-zinc-400"
                  }`}
                >
                  <span className="hidden sm:inline">{step}. </span>{label}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}
    </header>
  );
}
