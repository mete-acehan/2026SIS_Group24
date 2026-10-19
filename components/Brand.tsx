import Image from "next/image";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`inline-flex items-center ${compact ? "gap-2" : "gap-3"}`}>
      <Image
        src="/convene_logo.png"
        alt=""
        width={56}
        height={56}
        className={compact ? "size-[65px] object-contain" : "size-14 object-contain"}
      />
      <span className="text-lg font-bold tracking-[-0.02em] text-zinc-900">
        Convene
      </span>
    </span>
  );
}
