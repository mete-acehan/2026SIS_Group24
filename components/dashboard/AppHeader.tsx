import type { DashboardUser } from "@/types/dashboard";

type AppHeaderProps = {
  currentUser: DashboardUser;
};

export function AppHeader({ currentUser }: AppHeaderProps) {
  return (
    <header className="border-b border-app-border bg-surface">
      <div className="mx-auto flex h-[4.5rem] w-full max-w-[1536px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <div className="flex items-center gap-3" aria-label="CONVENE home">
          <span
            aria-hidden="true"
            className="grid size-9 grid-cols-2 place-content-center gap-1 rounded-[0.65rem] bg-primary shadow-sm"
          >
            <span className="size-1.5 rounded-full bg-white" />
            <span className="size-1.5 rounded-full bg-white/80" />
            <span className="size-1.5 rounded-full bg-white/80" />
            <span className="size-1.5 rounded-full bg-white" />
          </span>
          <span className="text-base font-bold tracking-[-0.02em]">CONVENE</span>
        </div>

        <div
          aria-label={`Current user: ${currentUser.fullName}`}
          className="grid size-10 place-items-center rounded-full bg-blue-100 text-sm font-semibold text-primary"
          title={currentUser.fullName}
        >
          {currentUser.initials}
        </div>
      </div>
    </header>
  );
}
