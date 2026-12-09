import { cn } from "@/lib/utils";

type Tono = "neutral" | "positive" | "negative";

export function KpiCard({ label, value, note, tone = "neutral" }: { label: string; value: string; note?: string; tone?: Tono }) {
  return (
    <div className="glass flex min-w-0 flex-col gap-1.5 rounded-lg px-4 py-4 sm:px-5 sm:py-[18px]">
      <span className="text-[13px] leading-[18px] text-ink-muted">{label}</span>
      <span className="tabular text-[22px] leading-[28px] font-medium tracking-[-0.03em] sm:text-[28px] sm:leading-[34px]">{value}</span>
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
