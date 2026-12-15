"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { coincideCliente } from "@/lib/pedidos";
import { formatImporte } from "@/lib/format";
import { Vacio } from "@/components/ui/panel";
import type { Cliente } from "@/lib/datos/tipos";

type Fila = Pick<Cliente,"nombre" | "id" | "contacto" | "origen"> & { cantidad: number; pendiente: number; comprado: number };
export function Lista({ clientes }: { clientes: Fila[] }) {
  const [q, buscar] = useState("");
  const filas = clientes.filter(c => coincideCliente(c,q));
  if (!clientes.length) return <Vacio titulo="Todavía no hay clientes">Agregá el primero acá o desde un presupuesto.</Vacio>;
  return <>
    <label className="mb-4 flex max-w-md items-center gap-2 rounded-full border border-line-strong bg-surface-sunken px-4 py-2.5 focus-within:ring-1 focus-within:ring-focus">
      <Search className="size-4 text-ink-muted" aria-hidden />
      <input aria-label="Buscar clientes" type="search" value={q} onChange={e => buscar(e.target.value)}
        placeholder="Nombre o contacto" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
    </label>
    {!filas.length && <Vacio titulo="No encontramos coincidencias">Probá con otro nombre o teléfono.</Vacio>}
    {filas.map(c => <Link key={c.id} href={`/clientes/${c.id}`}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-line py-4 text-sm hover:text-brand-text sm:grid-cols-[minmax(0,1.5fr)_1fr_1fr_24px]">
      <div className="min-w-0"><div className="truncate font-semibold">{c.nombre}</div>
        <div className="truncate text-xs text-ink-muted">{[c.contacto,c.origen].filter(Boolean).join(" · ") || "Sin contacto"}</div></div>
      <div className="hidden text-right sm:block">{formatImporte(c.comprado)}<div className="text-xs text-ink-muted">{c.cantidad} {c.cantidad === 1 ? "pedido" : "pedidos"}</div></div>
      <div className="text-right"><span className="tabular font-semibold">{formatImporte(c.pendiente)}</span><div className="text-xs text-ink-muted">Por cobrar</div></div>
      <ArrowUpRight aria-hidden className="hidden size-4 justify-self-end text-ink-muted sm:block" />
    </Link>)}
  </>;
}
