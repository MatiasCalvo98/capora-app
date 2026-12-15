import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Encabezado } from "@/components/app/encabezado";
import { EstadoPresupuestoChip } from "@/components/app/estado-presupuesto";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { buttonVariants } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { KpiCard } from "@/components/ui/kpi-card";
import { leerClientes, leerPresupuestos } from "@/lib/datos/presupuestos";
import { leerPedidos } from "@/lib/datos/pedidos";
import { formatFecha, formatImporte, hoyAR } from "@/lib/format";
import { indicadores, saldo, estadoCobro, ESTADOS } from "@/lib/pedidos";
import { calcularPresupuesto } from "@/lib/presupuesto";
import { Ficha } from "../ficha";

export const metadata = { title: "Ficha del cliente" };

export default function Page({ params }: PageProps<"/clientes/[id]">) {
  return <Suspense fallback={<CargandoPantalla />}><Detalle params={params} /></Suspense>;
}

async function Detalle({ params }: Pick<PageProps<"/clientes/[id]">,"params">) {
  const { id } = await params;
  const cliente = (await leerClientes()).find(c => c.id === id);
  if (!cliente) notFound();
  const [pedidos, presupuestos] = await Promise.all([leerPedidos(id), leerPresupuestos(id)]);
  const hoy = hoyAR();
  const r = indicadores(pedidos,hoy);
  return <>
    <Link className="px-1 text-[13px] font-semibold text-ink-muted" href="/clientes">← Clientes</Link>
    <Encabezado titulo={cliente.nombre} bajada={[cliente.contacto,cliente.origen].filter(Boolean).join(" · ") || "Sin contacto"}
      acciones={<Link href={`/presupuestos/nuevo?cliente=${id}`} className={buttonVariants({variant:"primary"})}>Nuevo presupuesto</Link>} />
    <div className="grid gap-3 sm:grid-cols-3">
      <KpiCard label="Total comprado" value={formatImporte(r.comprado)} note="Excluye cancelaciones" />
      <KpiCard label="Por cobrar" value={formatImporte(r.pendiente)} note={r.revisar ? formatImporte(r.revisar) + " a revisar por cancelaciones" : undefined} />
      <KpiCard label="Pedidos activos" value={String(r.activos)} note={pedidos.length + " en el historial"} />
    </div>
    <details className="solid rounded-[22px] px-5 py-4">
      <summary className="cursor-pointer text-sm font-semibold">Datos y notas del cliente</summary>
      <div className="mt-4"><Ficha cliente={cliente} /></div>
    </details>
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Panel titulo="Pedidos">
        {!pedidos.length && <p className="text-sm text-ink-muted">Sin pedidos por ahora.</p>}
        {pedidos.map(p => <Link key={p.id} href={`/pedidos/${p.id}`}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3 text-sm first:border-0 hover:text-brand-text">
          <div><b>N.º {p.numero} · {ESTADOS[p.estado]}</b><div className="text-xs text-ink-muted">{p.entrega ? "Entrega " + formatFecha(p.entrega) : "Sin fecha"}</div></div>
          <div className="text-right">{formatImporte(p.total)}
            <div className="text-xs text-ink-muted">{saldo(p)>0 ? "Faltan " + formatImporte(saldo(p)) : estadoCobro(p)}</div></div>
        </Link>)}
      </Panel>
      <Panel titulo="Presupuestos">
        {!presupuestos.length && <p className="text-sm text-ink-muted">Sin presupuestos por ahora.</p>}
        {presupuestos.map(p => <Link key={p.id} href={`/presupuestos/${p.id}`}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3 text-sm first:border-0 hover:text-brand-text">
          <div><b>N.º {p.numero}</b><div className="text-xs text-ink-muted">{formatFecha(p.creado)}</div></div>
          <EstadoPresupuestoChip estado={p.estado} vencido={!!p.validoHasta && p.validoHasta < hoy} />
          <span>{formatImporte(calcularPresupuesto(p.items,{...p,canal:p.canalHistorico,multObjetivo:3,multMinimo:2}).total)}</span>
        </Link>)}
      </Panel>
    </div>
  </>;
}
