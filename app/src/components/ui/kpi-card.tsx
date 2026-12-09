import { cn } from "@/lib/utils";

type Tono = "neutral" | "positive" | "negative";

export function KpiCard({ label, value, note, tone = "neutral" }: { label: string; value: string; note?: string; tone?: Tono }) {
  return (
    <div className="glass flex flex-col gap-1.5 rounded-lg px-5 py-[18px]">
      <span className="text-[13px] leading-[18px] text-ink-muted">{label}</span>
      <span className="tabular text-[28px] leading-[34px] font-medium tracking-[-0.03em]">{value}</span>
      {note ? (
        <span
          className={cn(
            "text-xs leading-[17px]",
            tone === "positive" && "font-semibold text-brand-text",
            tone === "negative" && "text-norinde-fg",
            tone === "neutral" && "text-ink-muted",
          )}
        >
          {note}
        </span>
      ) : null}
    </div>
  );
}
