import { leerImpresoras, leerTaller } from "@/lib/datos/leer";
import { sesion } from "@/lib/datos/sesion";
import Link from "next/link";

/** "Mi taller · 2 impresoras" al pie de la navegación. */
export async function ResumenTaller() {
  const [taller, impresoras] = await Promise.all([leerTaller(), leerImpresoras()]);
  const { supabase } = await sesion();
  const { data } = await supabase.rpc("estado_admin");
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
      {(data==="admin"||data==="verificar")&&<Link href="/admin" prefetch={false} className="mt-2 block text-brand-text">Capora Admin →</Link>}
    </div>
  );
}
