import Link from "next/link";
import { PackageOpen, TriangleAlert } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { inventarioMes } from "@/lib/datos/inventario";
import { cantidadTexto } from "@/lib/inventario";
import { formatARS, formatImporte, formatDuracion } from "@/lib/format";
import type { Pedido } from "@/lib/pedidos";

export async function ResumenInventario({pedidos}:{pedidos:Pedido[]}){
  const inv=await inventarioMes();
  if (!inv.materiales.length && !inv.fallas.length) return null;
  const revisar=pedidos.filter(p=>inv.faltantes.has(p.id));
  return <Panel titulo="Materiales del taller" acciones={<Link href="/insumos" className="text-sm font-semibold text-brand-text">Ver insumos →</Link>}>
    <div className="grid gap-4 [overflow-wrap:anywhere] sm:grid-cols-3">
      {[
        ["Valor de reposición",formatARS(inv.valor),inv.sinPrecio ? `${inv.sinPrecio} sin precio` : "Stock físico actual"],
        ["Filamento del mes",cantidadTexto(inv.gramos,"g"),`Incluye ${cantidadTexto(inv.perdidos,"g")} de merma`],
        ["Pérdida estimada del mes",formatImporte(inv.costo),`${inv.fallas.length} fallas · ${formatDuracion(inv.fallas.reduce((n,f)=>n+f.minutos_perdidos,0))}${inv.incompletas ? " · Costo parcial" : ""}`],
      ].map(([titulo,valor,nota])=><div key={titulo} className="min-w-0">
        <div className="text-[13px] text-ink-muted">{titulo}</div>
        <div className="tabular my-1 text-xl font-semibold tracking-tight sm:text-2xl">{valor}</div>
        <div className="text-xs text-ink-muted">{nota}</div>
      </div>)}
    </div>
    {!!(inv.bajos.length || revisar.length) && <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4 border-t border-line pt-4 text-sm">
      {!!inv.bajos.length && <div className="min-w-0 flex-[1_1_220px]">
        <div className="mb-2 font-semibold text-justo-fg"><PackageOpen className="mr-2 inline size-4"/>Para reponer · {inv.bajos.length}</div>
        {inv.bajos.slice(0,4).map(s=><Link href={`/insumos/${s.i.id}`} key={s.i.id} className="flex justify-between gap-2 py-1">
          <span className="truncate">{s.i.nombre}</span><span className="tabular shrink-0 text-ink-muted">{s.disponible<0?"Faltan ":"Libre "}{cantidadTexto(Math.abs(s.disponible),s.i.unidad)}</span>
        </Link>)}
      </div>}
      {!!revisar.length && <div className="min-w-0 flex-[1_1_220px]">
        <div className="mb-2 font-semibold text-norinde-fg"><TriangleAlert className="mr-2 inline size-4"/>Pedidos con faltantes · {revisar.length}</div>
        {revisar.slice(0,4).map(p=><Link key={p.id} href={`/pedidos/${p.id}`} className="block truncate py-1">
          N.º {p.numero} · {p.cliente?.nombre??"Sin cliente"} →</Link>)}
      </div>}
    </div>}
  </Panel>;
}
