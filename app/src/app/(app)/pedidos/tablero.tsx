"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, CalendarDays, Check, Layers3, PackageCheck, Printer, Search } from "lucide-react";
import { Panel, Vacio } from "@/components/ui/panel";
import { formatFecha, formatImporte, sumarDias } from "@/lib/format";
import { ACTIVOS, ESTADOS, activo, atrasado, coincideCliente, estadoCobro, normalizar, saldo, type Pedido } from "@/lib/pedidos";
import { cn } from "@/lib/utils";

const iconos = { por_imprimir: Layers3, imprimiendo: Printer, para_entregar: PackageCheck };

function porCierre(a: Pedido, b: Pedido) {
  return Date.parse(b.finalizado ?? b.creado) - Date.parse(a.finalizado ?? a.creado) || b.numero - a.numero;
}

function Tarjeta({ p, hoy, mostrarEstado }: { p: Pedido; hoy: string; mostrarEstado: boolean }) {
  const debe = saldo(p);
  const tarde = atrasado(p, hoy);
  const fecha = !p.entrega ? "Sin fecha" : p.entrega === hoy ? "Hoy" :
    p.entrega === sumarDias(hoy, 1) ? "Mañana" : formatFecha(p.entrega).slice(0, p.entrega.startsWith(hoy.slice(0,4)) ? 5 : 10);
  return <Link href={`/pedidos/${p.id}`}
    className="group solid flex min-w-0 flex-col gap-3 rounded-[18px] p-4 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-focus">
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
      <span className="tabular text-ink-muted">N.º {p.numero}{mostrarEstado && " · " + ESTADOS[p.estado]}</span>
      <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1",
        tarde ? "bg-norinde-bg text-norinde-fg" : p.entrega === hoy && activo(p) ? "bg-justo-bg text-justo-fg" : "bg-surface-sunken text-ink-muted")}>
        <CalendarDays aria-hidden className="size-3.5" />{tarde && "Atrasado · "}{fecha}
      </span>
    </div>
    {p.faltante && <span className="self-start rounded-full bg-justo-bg px-2.5 py-1 text-xs font-semibold text-justo-fg">Falta material</span>}
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-1 font-semibold tracking-[-0.015em]">
        <span className="truncate">{p.cliente?.nombre ?? "Sin cliente"}</span>
        <ArrowUpRight className="size-4 shrink-0 text-ink-subtle group-hover:text-brand-text" aria-hidden />
      </div>
      <p className="mt-1 line-clamp-2 text-[13px] leading-5 break-words text-ink-muted">
        {p.items.map(i => i.cantidad.toLocaleString("es-AR") + " × " + i.descripcion).join(" · ") || "Sin detalle"}
      </p>
    </div>
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
      <span className="tabular text-sm font-semibold">{formatImporte(p.total)}</span>
      <span className={cn("inline-flex flex-wrap items-center gap-1 font-medium", p.estado === "cancelado" ? "text-justo-fg" :
        debe ? "text-ink-muted" : "text-rinde-fg")}>
        {p.estado === "cancelado" ? (p.cobrado ? "Revisar " + formatImporte(p.cobrado) : "Cancelado") : debe ?
          (p.cobrado ? "Faltan " + formatImporte(debe) : "Sin cobrar") : <><Check className="size-3.5" />{estadoCobro(p)}</>}
      </span>
    </div>
  </Link>;
}

export function Tablero({ pedidos, hoy }: { pedidos: Pedido[]; hoy: string }) {
  const [vista, cambiar] = useState("curso");
  const [busqueda, buscar] = useState("");
  const [estado, filtrar] = useState("");
  const q = normalizar(busqueda);
  const lista = pedidos.filter(p => !q || (p.cliente && coincideCliente(p.cliente, q)) ||
    normalizar([p.numero, ...p.items.map(i => i.descripcion), p.cliente ? "" : "Sin cliente"].join(" ")).includes(q));
  const grupos = [
    { id: "curso", texto: "En curso", filas: lista.filter(activo) },
    { id: "cobros", texto: "Por cobrar", filas: lista.filter(p => saldo(p) > 0) },
    { id: "historial", texto: "Historial", filas: lista.filter(p => !activo(p)) },
  ];
  const actual = grupos.find(g => g.id === vista)!;
  const orden = (a: Pedido, b: Pedido) => (a.entrega ?? "9999").localeCompare(b.entrega ?? "9999") || a.numero - b.numero;
  const enCurso = vista === "curso";
  const opciones = enCurso ? ACTIVOS : vista === "historial" ? ["entregado","cancelado"] as const : [...ACTIVOS,"entregado"] as const;
  const filas = actual.filas.filter(p => !estado || p.estado === estado);
  filas.sort(vista === "historial" ? porCierre : orden);
  if (!pedidos.length) return <Panel><Vacio titulo="Todavía no tenés pedidos"
    accion={<Link href="/presupuestos/nuevo" className="text-sm font-semibold underline">Crear un presupuesto</Link>}>
    Cuando te confirmen un presupuesto enviado, elegí «Lo aceptó» para crear el pedido.
  </Vacio></Panel>;
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="glass flex max-w-full flex-wrap gap-1 rounded-[22px] p-1" role="group" aria-label="Vista de pedidos">
        {grupos.map(g => <button key={g.id} aria-pressed={g.id === vista} onClick={() => { cambiar(g.id); filtrar(""); }}
          className={cn("rounded-full px-2.5 py-2 text-xs font-semibold sm:px-4 sm:text-[13px]",
            g.id === vista ? "bg-action text-on-action" : "text-ink-muted hover:text-ink")}>
          {g.texto} <span className="tabular ml-0.5 opacity-70">{g.filas.length}</span></button>)}
      </div>
      <label className="glass flex min-w-0 flex-[1_1_220px] items-center gap-2 rounded-full px-4 py-2.5 focus-within:ring-1 focus-within:ring-focus sm:max-w-[330px]">
        <Search className="size-4 shrink-0 text-ink-muted" aria-hidden />
        <input aria-label="Buscar pedidos" type="search" value={busqueda} onChange={e => buscar(e.target.value)}
          placeholder="Cliente, producto o número" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </label>
      <select aria-label="Filtrar por estado" value={estado} onChange={e => filtrar(e.target.value)}
        className={cn("w-full rounded-md border border-line bg-surface-sunken px-3 py-2 text-sm sm:w-auto", enCurso && !estado && "md:hidden")}>
        <option value="">Todos los estados</option>
        {opciones.map(e => <option key={e} value={e}>{ESTADOS[e]}</option>)}
      </select>
    </div>
    {!filas.length ? <Panel><Vacio titulo={q || estado ? "No hay coincidencias" : enCurso ? "Todo al día" : vista === "cobros" ? "No quedan saldos por cobrar" : "Todavía no hay pedidos cerrados"}>
      {q || estado ? "Probá con otra búsqueda o cambiá el filtro." : enCurso ? "Los pedidos nuevos aparecerán acá." : null}
    </Vacio></Panel> : enCurso ? (
      <div className={cn("grid items-start gap-4", !estado && "md:grid-cols-3")}>
        {ACTIVOS.filter(e => !estado || e === estado).map(e => {
          const grupo = filas.filter(p => p.estado === e);
          const Icono = iconos[e];
          return <section key={e} className={cn("glass min-w-0 rounded-[24px] p-3", !grupo.length && "hidden md:block")}>
            <h2 className="mb-3 flex items-center gap-2 px-1.5 pt-1 text-sm font-semibold">
              <Icono className="size-4 text-brand-text" aria-hidden />{ESTADOS[e]}
              <span className="tabular ml-auto rounded-full bg-surface-sunken px-2.5 py-1 text-xs text-ink-muted">{grupo.length}</span>
            </h2>
            <div className="grid gap-3">
              {grupo.map(p => <Tarjeta key={p.id} p={p} hoy={hoy} mostrarEstado={false} />)}
              {!grupo.length && <p className="rounded-[18px] border border-dashed border-line-strong px-4 py-8 text-center text-[13px] text-ink-muted">Sin pedidos</p>}
            </div>
          </section>;
        })}
      </div>
    ) : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {filas.map(p => <Tarjeta key={p.id} p={p} hoy={hoy} mostrarEstado />)}
    </div>}
    {enCurso && !busqueda && pedidos.some(p => !activo(p)) && <Panel titulo="Últimos pedidos cerrados"
      acciones={<button className="text-sm font-semibold text-brand-text" onClick={() => { cambiar("historial"); filtrar(""); }}>Ver historial</button>}>
      {pedidos.filter(p => !activo(p)).sort(porCierre).slice(0,3).map(p => <Link key={p.id} href={`/pedidos/${p.id}`}
        className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 text-sm first:border-0">
        <span className="tabular text-ink-muted">N.º {p.numero}</span>
        <span className="min-w-0 flex-1 truncate font-semibold">{p.cliente?.nombre ?? "Sin cliente"}</span>
        <span className="text-xs text-ink-muted">{ESTADOS[p.estado]}</span>
        <span className={cn("tabular text-right", p.estado === "cancelado" && p.cobrado && "text-justo-fg")}>
          {saldo(p) > 0 ? "Faltan " + formatImporte(saldo(p)) : estadoCobro(p)}</span>
      </Link>)}
    </Panel>}
  </>;
}
