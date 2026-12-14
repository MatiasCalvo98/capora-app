import { leerImpresoras, leerTaller } from "@/lib/datos/leer";

/** "Mi taller · 2 impresoras" al pie de la navegación. */
export async function ResumenTaller() {
  const [taller, impresoras] = await Promise.all([leerTaller(), leerImpresoras()]);
  const detalle =
    impresoras.length === 0
      ? "Sin impresoras cargadas"
      : impresoras.length === 1
        ? `1 impresora · ${impresoras[0].modelo ?? impresoras[0].nombre}`
        : `${impresoras.length} impresoras`;
  return (
    <div className="text-xs leading-[17px] text-ink-muted">
      {taller.nombre}
      <b className="block font-semibold text-ink">{detalle}</b>
    </div>
  );
}
