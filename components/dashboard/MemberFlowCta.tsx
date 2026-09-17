export function MemberFlowCta() {
  return (
    <aside className="mt-10 flex flex-col gap-5 rounded-2xl border border-primary-border bg-primary-soft px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-base font-semibold text-[#234a9f]">
          Experience the member flow
        </h2>
        <p className="mt-1 text-sm font-medium text-primary sm:text-base">
          See how group members submit their availability and preferences
        </p>
      </div>

      <button
        type="button"
        aria-disabled="true"
        aria-describedby="member-flow-status"
        className="inline-flex min-h-12 w-fit cursor-not-allowed items-center justify-center gap-1 rounded-xl border border-primary-border bg-white px-5 py-3 text-sm font-semibold text-primary outline-none focus-visible:ring-3 focus-visible:ring-primary/25 sm:text-base"
      >
        Preview member flow <span aria-hidden="true">→</span>
        <span id="member-flow-status" className="sr-only">
          Coming soon
        </span>
      </button>
    </aside>
  );
}
