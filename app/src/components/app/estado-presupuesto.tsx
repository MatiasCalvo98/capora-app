import type { EstadoPresupuesto } from "@/lib/datos/tipos";
import { ESTADO_PRESUPUESTO_TEXTO } from "@/lib/datos/tipos";
import { cn } from "@/lib/utils";

const CLASES: Record<EstadoPresupuesto, string> = {
  borrador: "border border-line-strong text-ink-muted",
  enviado: "bg-glass text-ink",
  aceptado: "bg-rinde-bg text-rinde-fg",
  rechazado: "bg-norinde-bg text-norinde-fg",
  vencido: "bg-justo-bg text-justo-fg",
};

/** Estado de un presupuesto. Uno enviado o en borrador cuya validez pasó se muestra como vencido. */
export function EstadoPresupuestoChip({ estado, vencido = false }: { estado: EstadoPresupuesto; vencido?: boolean }) {
  const visible = vencido && (estado === "enviado" || estado === "borrador") ? "vencido" : estado;
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium", CLASES[visible])}>
      {ESTADO_PRESUPUESTO_TEXTO[visible]}
    </span>
  );
}
