import Link from "next/link";
import { ArrowUpRight, Boxes, PackagePlus, Scale, Bell } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { Campo, Campos } from "@/components/ui/campo";
import { FormAccion } from "@/components/ui/form-accion";
import { KpiCard } from "@/components/ui/kpi-card";
import { historiaInsumo, leerInventario, type SaldoStock, type Inventario } from "@/lib/datos/inventario";
import type { Insumo } from "@/lib/datos/tipos";
import { cantidadTexto } from "@/lib/inventario";
import { numParaCampo } from "@/lib/numeros";
import { formatARS } from "@/lib/format";
import { registrar } from "./inventario-acciones";

export function IndicadoresStock({ inv }: { inv: Inventario }) {
  if (!inv.materiales.length) return <Panel titulo="Control de stock opcional"
    descripcion="Abrí un insumo y cargá lo que te queda. Desde ese momento vas a ver cuánto hay disponible para los próximos pedidos." />;
  return <div className="grid gap-3 [overflow-wrap:anywhere] sm:grid-cols-3">
    <KpiCard label="Valor de reposición" value={formatARS(inv.valor)}
      note={inv.sinPrecio ? `${inv.sinPrecio} sin precio, fuera del total` : "Sobre el stock físico"} />
    <KpiCard label="Para reponer" value={String(inv.bajos.length)} tone={inv.bajos.length?"negative":"positive"}
      note={inv.bajos.length?"En el mínimo o por debajo":"Por encima del mínimo"} />
    <KpiCard label="Pedidos con faltantes" value={String(inv.faltantes.size)} note="Según el orden de reserva" />
  </div>;
}

export function Bobina({color}:{color:string|null}){
  return <svg viewBox="0 0 48 48" aria-hidden className="size-10 flex-none rounded-full border border-line-strong bg-surface-sunken p-0.5">
    <g fill={color ?? "var(--brand)"} stroke="var(--line-strong)" strokeWidth=".45">
      {[18,30,38,42,44,42,38,30,18].map((w,k)=> {
        const hueco = k>=2 && k<=6 ? 16 - Math.abs(4-k)*2 : 0;
        const ancho = (w-hueco)/2;
        return <g key={k} transform={`translate(0 ${4+k*4.6})`}>
          <rect x={24-w/2} width={hueco ? ancho : w} height="3.7" rx="1.85" />
          {hueco>0 && <rect x={24+hueco/2} width={ancho} height="3.7" rx="1.85" />}
        </g>;
      })}
    </g>
  </svg>;
}

export function Balance({s}:{s:SaldoStock}){
  const t=(n:number)=>cantidadTexto(n,s.i.unidad);
  return <div className="mt-1 flex flex-col gap-2">
    <div className="tabular flex flex-wrap justify-between gap-2 text-[13px] text-ink-muted">
      <span>Físico <b className="text-ink">{t(s.fisico)}</b></span>
      <span>Reservado <b className="text-ink">{t(s.reservado)}</b></span>
      <span className={s.disponible<0?"text-norinde-fg":s.bajo?"text-justo-fg":"text-brand-text"}>
        {s.disponible<0 ? "Faltan " : "Disponible "}<b>{t(Math.abs(s.disponible))}</b>{s.bajo && s.disponible>=0 && " · Reponer"}
      </span>
    </div>
    <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-sunken" aria-hidden>
      <div className={s.bajo?"bg-justo-fg":"bg-brand"} style={{width:Math.max(0,s.disponible)/Math.max(s.fisico,s.i.presentacion)*100+"%"}} />
      <div className="bg-ink-subtle/40" style={{width:Math.min(s.reservado,s.fisico)/Math.max(s.fisico,s.i.presentacion)*100+"%"}} />
    </div>
  </div>;
}

const fecha = new Intl.DateTimeFormat("es-AR",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"America/Argentina/Buenos_Aires"});
const nombres:Record<string,string>={alta:"Stock inicial",compra:"Compra",ajuste:"Ajuste",consumo:"Impresión",falla:"Falla",reserva:"Reserva","liberación":"Reserva liberada"};

export async function StockInsumo({i}:{i:Insumo}){
  const s=(await leerInventario()).stock.get(i.id);
  if(!i.activo) return null;
  const accion=(tipo:Parameters<typeof registrar>[0])=>registrar.bind(null,tipo,i.id,crypto.randomUUID());
  const minimo=<Campo etiqueta="Avisarme al llegar a" name="minimo" numerico sufijo={i.unidad} defaultValue={numParaCampo(s?.minimo??0)} />;
  if(!s) return <Panel titulo="Activar inventario" descripcion="Opcional. Cargá lo que tenés hoy. Solo se reservará material para pedidos nuevos.">
    <FormAccion accion={accion("alta")} textoBoton="Activar inventario">
      <Campos><Campo etiqueta="Stock físico inicial" name="cantidad" numerico sufijo={i.unidad} placeholder="0" />{minimo}</Campos>
    </FormAccion>
  </Panel>;
  const historial=await historiaInsumo(i.id);
  return <Panel titulo="Inventario" descripcion={`Mínimo de ${cantidadTexto(s.minimo,i.unidad)} · ${i.precioUnidad==null?"Sin precio de reposición":formatARS(s.fisico*i.precioUnidad)+" de reposición"}`}>
    <Balance s={s} />
    <div className="mt-5 grid gap-2">
      <details className="rounded-lg bg-surface-sunken px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-brand-text"><PackagePlus className="mr-2 inline size-4" />Registrar compra</summary>
        <FormAccion limpiar className="mt-4" accion={accion("compra")} textoBoton="Guardar compra">
          <Campos><Campo etiqueta="Cantidad que ingresa" name="cantidad" id="compra-cantidad" numerico sufijo={i.unidad} />
          <Campo etiqueta={`Precio por ${cantidadTexto(i.presentacion,i.unidad)}`} name="precio" id="compra-precio" numerico prefijo="$"
            ayuda="Opcional. Actualiza el precio de reposición y el catálogo." /></Campos>
        </FormAccion>
      </details>
      <details className="rounded-lg bg-surface-sunken px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold"><Scale className="mr-2 inline size-4" />Ajustar stock</summary>
        <FormAccion limpiar className="mt-4" accion={accion("ajuste")} textoBoton="Guardar ajuste">
          <Campos><Campo etiqueta="Cantidad a sumar o restar" name="cantidad" id="ajuste-cantidad" numerico sufijo={i.unidad} ayuda="Usá el signo menos para descontar." />
          <Campo etiqueta="Motivo" name="motivo" maxLength={300} placeholder="Pesaje de la bobina" /></Campos>
        </FormAccion>
      </details>
      <details className="rounded-lg bg-surface-sunken px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold"><Bell className="mr-2 inline size-4" />Cambiar mínimo</summary>
        <FormAccion className="mt-4" accion={accion("minimo")} textoBoton="Guardar mínimo">{minimo}</FormAccion>
      </details>
    </div>
    <details className="mt-5 text-sm" open>
      <summary className="cursor-pointer font-semibold"><Boxes className="mr-2 inline size-4"/>Movimientos · {historial.length}</summary>
      <ul className="mt-3 max-h-80 overflow-auto">
        {historial.map(m=>{
          const reserva=m.tipo==="reserva"||m.tipo==="liberación";
          return <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3">
            <div className="min-w-0 break-words"><b>{nombres[m.tipo]}</b>
              {m.pedido && <Link className="ml-2 text-brand-text" href={`/pedidos/${m.pedido}`}>Ver pedido <ArrowUpRight className="inline size-3"/></Link>}
              <p className="mt-1 text-xs text-ink-muted">{fecha.format(new Date(m.fecha))}{m.motivo && " · "+m.motivo}</p></div>
            <span className="tabular font-medium">{!reserva && m.cantidad>0 && "+"}{cantidadTexto(m.cantidad,i.unidad)}</span>
          </li>;
        })}
      </ul>
    </details>
  </Panel>;
}
