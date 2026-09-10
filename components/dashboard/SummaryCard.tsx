type SummaryCardProps = {
  value: number;
  label: string;
  supportingText: string;
};

export function SummaryCard({ value, label, supportingText }: SummaryCardProps) {
  return (
    <article className="rounded-2xl border border-app-border bg-surface px-7 py-6">
      <p className="text-3xl font-semibold tracking-[-0.03em] tabular-nums">{value}</p>
      <h3 className="mt-2 text-base font-semibold text-[#33415b]">{label}</h3>
      <p className="mt-1 text-sm font-medium text-subtle">{supportingText}</p>
    </article>
  );
}
