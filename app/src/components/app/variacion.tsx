import { formatPct } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Cambio de precio contra el anterior: ▲ 12% (subió, en ámbar) · ▼ 5%. */
export function Variacion({ valor }: { valor: number | null }) {
  if (valor == null || Math.abs(valor) < 0.005) return <span className="text-ink-subtle">—</span>;
  const sube = valor > 0;
  return (
    <span className={cn("tabular whitespace-nowrap", sube ? "text-justo-fg" : "text-rinde-fg")}>
      <span aria-hidden="true">{sube ? "▲" : "▼"}</span>
      <span className="sr-only">{sube ? "Subió" : "Bajó"}</span> {formatPct(Math.abs(valor))}
    </span>
  );
}
