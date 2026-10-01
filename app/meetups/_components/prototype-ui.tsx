import type { PrototypeParticipant } from "@/types/prototype";

export function Avatar({ participant, size = "md" }: { participant: PrototypeParticipant; size?: "sm" | "md" }) {
  return (
    <span
      className={`inline-flex flex-none items-center justify-center rounded-full font-medium ${participant.avatarClass} ${
        size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-xs"
      }`}
      aria-hidden="true"
    >
      {participant.initials}
    </span>
  );
}

export function CheckIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className} aria-hidden="true">
      <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.415l-7.09 7.09a1 1 0 01-1.415 0L4.296 9.89a1 1 0 111.415-1.414l3.09 3.09 6.383-6.384a1 1 0 011.415 0z" clipRule="evenodd" />
    </svg>
  );
}

export function ScoreRing({ score }: { score: number }) {
  const circumference = 2 * Math.PI * 15.5;
  const filled = (score / 100) * circumference;
  const color = score >= 90 ? "text-emerald-500" : score >= 85 ? "text-blue-500" : "text-amber-500";

  return (
    <div className="relative flex h-14 w-14 flex-none items-center justify-center" aria-label={`MeetScore ${score}`}>
      <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3" className="stroke-zinc-200" />
        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${filled} ${circumference}`} className={color} stroke="currentColor" />
      </svg>
      <span className="absolute text-sm font-semibold text-zinc-900">{score}</span>
    </div>
  );
}

export function ResponseProgress({ value, max }: { value: number; max: number }) {
  return <progress className="response-progress" value={value} max={max}>{value} of {max}</progress>;
}
