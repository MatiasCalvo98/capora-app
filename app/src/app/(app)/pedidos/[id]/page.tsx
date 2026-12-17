import { ProduccionPedido } from "../../produccion/resumen";
import { RentabilidadPedido } from "../rentabilidad";
import { leerInventario } from "@/lib/datos/inventario";
import { MaterialesPedido } from "../materiales";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CheckCircle2, Wallet } from "lucide-react";
import { Encabezado } from "@/components/app/encabezado";
import { Campo, Selector } from "@/components/ui/campo";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { FormAccion } from "@/components/ui/form-accion";
import { Panel } from "@/components/ui/panel";
import { buttonVariants } from "@/components/ui/button";
import { leerPedido, leerCobros } from "@/lib/datos/pedidos";
import { formatFecha, formatImporte, formatPct, hoyAR } from "@/lib/format";
import { ACTIVOS, ESTADOS, CONCEPTOS, MEDIOS, activo, atrasado, estadoCobro, saldo } from "@/lib/pedidos";
import { anular, cambiar, editar } from "../acciones";
import { FormCobro } from "../cobrar";

export const metadata = { title: "Detalle del pedido" };

export default function Page({ params }: PageProps<"/pedidos/[id]">) {
  return <Suspense fallback={<CargandoPantalla />}><Detalle params={params} /></Suspense>;
}

async function Detalle({ params }: Pick<PageProps<"/pedidos/[id]">,"params">) {
  const { id } = await params;
  const p = await leerPedido(id);
  if (!p) notFound();
  const [cobros,inv] = await Promise.all([leerCobros(id),leerInventario()]);
  const reservado = inv.materiales.some(s=>s.pendientes.some(r=>r.pedido_id===id));
  const hoy = hoyAR();
  const falta = saldo(p);
  const cancelado = p.estado === "cancelado";
  const enCurso = activo(p);
  const siguiente = p.estado === "imprimiendo" ? "para_entregar" : "imprimiendo";
  const entrega = p.entrega ? formatFecha(p.entrega) : "A coordinar";
  return <>
    <Link href="/pedidos" className="px-1 text-[13px] font-semibold text-ink-muted hover:text-ink">← Pedidos</Link>
    <Encabezado titulo={`Pedido N.º ${p.numero}`} bajada={<span className="inline-flex flex-wrap items-center gap-2">
      <span className="rounded-full bg-surface-sunken px-3 py-1 text-xs font-semibold">{ESTADOS[p.estado]}</span>
      <span className={atrasado(p,hoy) ? "text-norinde-fg" : ""}>{atrasado(p,hoy) ? "Atrasado · " : "Entrega prevista · "}{entrega}</span>
      </span>} acciones={p.presupuestoId && <Link className={buttonVariants({size:"sm"})} href={`/presupuestos/${p.presupuestoId}`}>
        Ver presupuesto <ArrowUpRight className="size-4" aria-hidden /></Link>} />
    <div className="flex flex-wrap items-start gap-5">
      <div className="flex min-w-0 flex-[2_1_460px] flex-col gap-5">
        <Panel titulo="Trabajo" descripcion={p.canal + " · pedido del " + formatFecha(p.creado)}>
          {p.cliente ? <Link href={`/clientes/${p.cliente.id}`} className="mb-4 flex items-center justify-between gap-2 rounded-lg bg-surface-sunken p-4">
            <span className="min-w-0 break-words"><b>{p.cliente.nombre}</b><span className="block text-sm text-ink-muted">{p.cliente.contacto}</span></span>
            <ArrowUpRight className="size-4 shrink-0" aria-hidden /></Link> : <p className="mb-4 text-sm text-ink-muted">Sin cliente asignado</p>}
          {p.items.map((i,n) => <div key={n} className="flex flex-wrap justify-between gap-2 border-b border-line py-3 text-sm">
            <div className="min-w-0 break-words"><b>{i.descripcion}</b>
              <div className="tabular mt-1 text-ink-muted">{i.cantidad.toLocaleString("es-AR")} × {formatImporte(i.precio)}</div></div>
            <span className="tabular">{formatImporte(i.cantidad*i.precio)}</span>
          </div>)}
          {p.descuento > 0 && <p className="mt-3 text-sm text-ink-muted">Descuento acordado · {formatPct(p.descuento)}</p>}
          <div className="mt-3 flex justify-between gap-3 font-semibold"><span>Total</span><span className="tabular">{formatImporte(p.total)}</span></div>
          {p.notas && <p className="mt-4 text-sm break-words whitespace-pre-wrap text-ink-muted">{p.notas}</p>}
        </Panel>
        <ProduccionPedido p={p}/>
        <MaterialesPedido p={p} inv={inv} />
        <RentabilidadPedido p={p} />
        {enCurso && <Panel titulo="Producción" descripcion="El estado del trabajo se actualiza por separado de los cobros.">
          {p.estado === "para_entregar" && <details className="mb-5 border-b border-line pb-4">
            <summary className="cursor-pointer font-semibold text-brand-text">Marcar como entregado</summary>
            <FormAccion accion={cambiar.bind(null,id)} textoBoton="Confirmar entrega" className="mt-4">
              <input type="hidden" name="estado" value="entregado" />
              <input type="hidden" name="confirmar" value="si" />
              <p className="text-sm">El pedido pasa al historial. {falta > 0
                ? `Quedan ${formatImporte(falta)} en «Por cobrar».`
                : "Ya está cobrado."}</p>
            </FormAccion>
          </details>}
          {reservado && <p className="mb-3 text-sm text-ink-muted">Para pasar a entrega, usá «Finalizar impresión» en Materiales y fallas.</p>}
          {!p.consumido && <FormAccion key={p.estado} accion={cambiar.bind(null,id)} textoBoton="Actualizar estado">
            <Selector etiqueta="Pasar a" name="estado" defaultValue={reservado && siguiente==="para_entregar"?"por_imprimir":siguiente}>
              {ACTIVOS.filter(e => e !== p.estado && !(reservado && e==="para_entregar"))
                .map(e => <option value={e} key={e}>{ESTADOS[e]}</option>)}
            </Selector>
          </FormAccion>}
          <details className="mt-5 border-t border-line pt-4">
            <summary className="cursor-pointer text-sm font-semibold">Editar entrega y observaciones</summary>
            <FormAccion accion={editar.bind(null,id)} className="mt-4">
              <Campo etiqueta="Fecha de entrega" name="entrega" type="date" defaultValue={p.entrega ?? ""} />
              <label className="text-[13px] text-ink-muted">Observaciones del taller
                <textarea className="mt-1.5 block w-full rounded-md border border-line-strong bg-surface-sunken p-3 text-sm text-ink"
                  rows={3} name="notas" defaultValue={p.notas ?? ""} maxLength={2000} /></label>
            </FormAccion>
          </details>
          <details className="mt-4 border-t border-line pt-4">
            <summary className="cursor-pointer text-sm font-semibold text-norinde-fg">Cancelar pedido</summary>
            <FormAccion accion={cambiar.bind(null,id)} textoBoton="Confirmar cancelación" variante="secondary" className="mt-4">
              <input type="hidden" name="estado" value="cancelado" />
              <p className="text-sm">El pedido pasa al historial. {reservado && "Se libera el material reservado. "}{(p.consumido || reservado) && "Se conservan los consumos y fallas. "}{p.cobrado > 0 && "Los cobros se conservan y deberás revisarlos."}</p>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirmar" value="si" /> Quiero cancelar este pedido.</label>
            </FormAccion>
          </details>
        </Panel>}
      </div>
      <div className="flex min-w-0 flex-[1_1_350px] flex-col gap-5">
        <section className="glass rounded-[24px] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="inline-flex items-center gap-2"><Wallet aria-hidden className="size-4" />{cancelado ? "Cobrado antes de cancelar" : "Falta cobrar"}</span>
            <span className="rounded-full bg-surface-sunken px-3 py-1 text-xs font-semibold">{estadoCobro(p)}</span>
          </div>
          <div className="tabular my-2 break-words text-3xl font-semibold tracking-tight">{formatImporte(cancelado ? p.cobrado : falta)}</div>
          <div className="my-3 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
            <div className="h-full rounded-full bg-brand" style={{width: (p.total ? Math.min(100, p.cobrado/p.total*100) : 0) + "%"}} />
          </div>
          <p className="tabular text-sm text-ink-muted">{formatImporte(p.cobrado)} de {formatImporte(p.total)} cobrados</p>
          {p.sena > 0 && !cancelado && <p className="mt-1 text-[13px] text-ink-muted">Seña solicitada · {formatImporte(p.sena)}</p>}
          {cancelado && p.cobrado > 0 && <p className="mt-2 text-sm text-justo-fg">Revisá el dinero recibido. Cancelar el pedido no devuelve el pago.</p>}
        </section>
        {falta > 0 && <Panel titulo="Nuevo cobro" descripcion="Registrá solo el dinero que ya recibiste.">
          <FormCobro key={cobros.length + "-" + p.cobrado} pedido={id} clave={crypto.randomUUID()} hoy={hoy}
            falta={falta} sena={p.sena} parcial={p.cobrado > 0} />
        </Panel>}
        <Panel titulo="Historial de cobros">
          {!cobros.length && <p className="text-sm text-ink-muted">Todavía no registraste cobros.</p>}
          {cobros.map(c => <div key={c.id} className="border-t border-line py-4 first:border-0 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
              <span>{CONCEPTOS[c.concepto]}</span>
              <span className={c.anulado ? "line-through" : "tabular inline-flex items-center gap-2"}>
                {!c.anulado && <CheckCircle2 className="size-4 text-brand-text" aria-hidden />}{formatImporte(c.monto)}</span>
            </div>
            <div className="mt-1 text-xs text-ink-muted">{formatFecha(c.fecha)} · {MEDIOS[c.medio]}</div>
            {c.anulado ? <p className="mt-2 text-sm break-words text-justo-fg">Anulado el {formatFecha(c.anulado)} · {c.motivo}</p> :
              <details className="mt-2"><summary className="cursor-pointer text-xs text-ink-muted">Anular cobro</summary>
                <FormAccion className="mt-3" accion={anular.bind(null,id,c.id)} textoBoton="Confirmar anulación" variante="secondary">
                  <Campo etiqueta="Motivo" name="motivo" id={"motivo-"+c.id} maxLength={300} ayuda="Corrige el registro. No realiza una devolución de dinero." />
                </FormAccion>
              </details>}
          </div>)}
        </Panel>
      </div>
    </div>
  </>;
}
