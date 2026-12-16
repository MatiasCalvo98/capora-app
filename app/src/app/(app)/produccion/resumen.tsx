import Link from "next/link";
import { Radio } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { leerEquipos, leerPlacas, leerCola } from "@/lib/datos/produccion";
import { leerImpresoras } from "@/lib/datos/leer";
import { avance, estimarCosto, vigente, tandasPendientes } from "@/lib/produccion";
import type { Pedido } from "@/lib/pedidos";
import { formatDuracion, formatImporte } from "@/lib/format";

export async function ResumenProduccion() {
  const equipos = await leerEquipos();
  const ahora = new Date().getTime();
  const vivas = equipos.filter((e) => e.vinculado && vigente(e.recibido, ahora) && e.estado !== "Fuera de línea");
  return (
    <Link
      className="glass flex flex-wrap items-center justify-between gap-3 rounded-[24px] p-5 text-sm"
      href="/produccion"
    >
      <span className="flex items-center gap-2 font-semibold">
        <Radio className="size-5 text-brand-text" />
        Producción
      </span>
      <span className="text-ink-muted">
        {equipos.length
          ? vivas.length +
            " conectadas · " +
            vivas.filter((e) => e.estado === "Imprimiendo").length +
            " imprimiendo"
          : "Conectá tus impresoras"}
      </span>
      <span className="font-semibold text-brand-text">Ver taller →</span>
    </Link>
  );
}
export async function ProduccionPedido({ p }: { p: Pedido }) {
  const [placas, cola, maquinas] = await Promise.all([leerPlacas(p.id), leerCola(p.id), leerImpresoras()]);
  const pendientes = tandasPendientes(cola, [p]);
  const estado = avance(
    placas,
    p.items.reduce((a, i) => a + i.cantidad, 0),
  );
  const ruta = "/produccion?pedido=" + p.id;
  if (!placas.length && !pendientes.length && !["por_imprimir", "imprimiendo"].includes(p.estado)) return null;
  return (
    <Panel
      titulo="Tandas de impresión"
      acciones={
        <Link className="text-sm font-semibold text-brand-text" href={ruta + "&vista=cola"}>
          Ver cola · {pendientes.length} →
        </Link>
      }
    >
      <div className="text-sm">
        {estado.terminadas} terminadas · {estado.enCurso} en curso · {estado.pendientes} pendientes
      </div>
      <div className="my-3 h-2 overflow-hidden rounded-full bg-surface-sunken">
        <div className="h-full rounded-full bg-brand" style={{ width: estado.porcentaje + "%" }} />
      </div>
      <p className="text-sm font-medium">{estado.porcentaje} % estimado por unidades</p>
      {placas.map((x) => (
        <p key={x.id} className="mt-2 text-sm text-ink-muted">
          {maquinas.find((m) => m.id === x.impresora_id)?.nombre} · {x.unidades} u. · {x.estado} ·{" "}
          {formatDuracion(Math.round(x.segundos / 60))} · {formatImporte(estimarCosto(x).total)}
        </p>
      ))}
      <Link className="mt-3 inline-block text-sm font-semibold text-brand-text" href={ruta + "&vista=historial"}>
        Historial del pedido →
      </Link>
      <p className="mt-2 text-xs text-ink-muted">
        Revisá las piezas y confirmá el consumo al terminar todas las tandas.
      </p>
    </Panel>
  );
}
