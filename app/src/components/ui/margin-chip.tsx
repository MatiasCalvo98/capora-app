import type { EstadoMargen } from "@/lib/costos";
import { formatPct } from "@/lib/format";
import { cn } from "@/lib/utils";

const ESTADOS: Record<EstadoMargen, { simbolo: string; palabra: string; clase: string }> = {
  rinde: { simbolo: "▲", palabra: "Rinde", clase: "bg-rinde-bg text-rinde-fg" },
  justo: { simbolo: "●", palabra: "Justo", clase: "bg-justo-bg text-justo-fg" },
  norinde: { simbolo: "▼", palabra: "No rinde", clase: "bg-norinde-bg text-norinde-fg" },
};

/** Estado de margen: símbolo, palabra y porcentaje. El color nunca va solo. */
export function MarginChip({ estado, margen, className }: { estado: EstadoMargen; margen: number; className?: string }) {
  const e = ESTADOS[estado];
  return (
    <span className={cn("tabular inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs", e.clase, className)}>
      <span aria-hidden="true">{e.simbolo}</span>
      {e.palabra} {formatPct(margen)}
    </span>
  );
}
