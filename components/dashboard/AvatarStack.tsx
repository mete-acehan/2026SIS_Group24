import type { AvatarTone, DashboardParticipant } from "@/types/dashboard";

const avatarStyles: Record<AvatarTone, string> = {
  blue: "bg-blue-100 text-blue-700",
  indigo: "bg-indigo-100 text-indigo-700",
  rose: "bg-rose-100 text-rose-700",
  green: "bg-emerald-100 text-emerald-700",
  amber: "bg-amber-100 text-amber-700",
  slate: "bg-slate-100 text-slate-600",
};

type AvatarStackProps = {
  participants: DashboardParticipant[];
  maxVisible?: number;
};

export function AvatarStack({ participants, maxVisible = 4 }: AvatarStackProps) {
  const visibleParticipants = participants.slice(0, maxVisible);
  const hiddenCount = participants.length - visibleParticipants.length;

  return (
    <ul
      aria-label={`Participants: ${participants.map((participant) => participant.name).join(", ")}`}
      className="flex items-center"
    >
      {visibleParticipants.map((participant, index) => (
        <li
          key={participant.id}
          aria-label={`${participant.name}, ${participant.response === "responded" ? "responded" : "awaiting response"}`}
          className={`grid size-8 place-items-center rounded-full border-2 border-white text-[0.65rem] font-semibold ${avatarStyles[participant.avatarTone]} ${index > 0 ? "-ml-2" : ""}`}
          title={participant.name}
        >
          <span aria-hidden="true">{participant.initials}</span>
        </li>
      ))}
      {hiddenCount > 0 && (
        <li
          aria-label={`${hiddenCount} more participants`}
          className="-ml-2 grid size-8 place-items-center rounded-full border-2 border-white bg-slate-100 text-[0.65rem] font-semibold text-slate-500"
        >
          <span aria-hidden="true">+{hiddenCount}</span>
        </li>
      )}
    </ul>
  );
}
