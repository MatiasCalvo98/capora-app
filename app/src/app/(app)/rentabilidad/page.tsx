import { Suspense } from "react";
import Link from "next/link";
import { z } from "zod";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { Panel } from "@/components/ui/panel";
import { Campo } from "@/components/ui/campo";
import { Button, buttonVariants } from "@/components/ui/button";
import { KpiCard } from "@/components/ui/kpi-card";
import { informe } from "@/lib/datos/rentabilidad";
import { leerTaller } from "@/lib/datos/leer";
import { formatFecha, formatImporte, formatPct, hoyAR, sumarDias } from "@/lib/format";
import { evolucion, rankings } from "@/lib/rentabilidad";
import { precioDirecto, netoCanal } from "@/lib/costos";
import { VENTA_DIRECTA } from "@/lib/presupuesto";
import { Gastos } from "./gastos";
import { Grafico } from "./grafico";

export const metadata={title:"Rentabilidad"};
type Props=PageProps<"/rentabilidad">;
const dinero=(n:number|null)=>n==null?"—":formatImporte(n);
const porcentaje=(n:number|null)=>n==null?"—":formatPct(n);
const periodos={hoy:"Hoy",semana:"Últimos 7 días",mes:"Este mes",anterior:"Mes anterior"};

export default function Page({searchParams}:Props){
  return <>
    <Encabezado titulo="Rentabilidad" bajada="Cuánto vendiste, cuánto cobraste y qué te quedó en el taller."
      acciones={<a href="#gastos" className={buttonVariants({size:"sm"})}>Gastos del taller</a>}/>
    <Suspense fallback={<CargandoPantalla/>}><Contenido searchParams={searchParams}/></Suspense>
  </>;
}

function Ranking({titulo,lista,nota}:{titulo:string;lista:ReturnType<typeof rankings>["canales"];nota:string}){
  const max=Math.max(1,...lista.map(g=>Math.abs(g.ganancia)));
  return <Panel titulo={titulo} descripcion={nota}>
    {!lista.length && <p className="text-sm text-ink-muted">Todavía no hay ventas con costos en este período.</p>}
    {lista.slice(0,6).map((g,i)=><div key={i} className="mb-4 text-sm">
      <div className="flex flex-wrap justify-between gap-1 font-semibold"><span className="break-words">{g.nombre}</span>
        <span className="tabular">{dinero(g.ganancia)}</span></div>
      <div className="my-2 h-2 rounded-full bg-surface-sunken"><div className={"h-full rounded-full "+(g.ganancia<0?"bg-norinde-fg":"bg-brand")} style={{width:100*Math.abs(g.ganancia)/max+"%"}}/></div>
      <p className="tabular text-xs text-ink-muted">{dinero(g.venta)} vendidos · {porcentaje(g.margen)} de margen{g.estimado?" · Estimado":g.hora!=null?" · "+dinero(g.hora)+"/h":""}</p>
    </div>)}
  </Panel>;
}

async function Contenido({searchParams}:Pick<Props,"searchParams">){
  const [q,taller]=await Promise.all([searchParams,leerTaller()]);
  const hoy=hoyAR(), inicio=hoy.slice(0,7)+"-01", anterior=sumarDias(inicio,-1);
  const personalizado=q.periodo==="personalizado";
  const valido=(d:unknown):d is string=>typeof d==="string" && d>="2000-01-01" && d<="2100-12-31" && z.iso.date().safeParse(d).success;
  const fechas=personalizado && valido(q.desde) && valido(q.hasta) && q.desde<=q.hasta ? {desde:q.desde,hasta:q.hasta}:null;
  const periodo=fechas?"personalizado":typeof q.periodo==="string" && Object.hasOwn(periodos,q.periodo)?q.periodo:"mes";
  const rango=fechas??(periodo==="anterior"?{desde:anterior.slice(0,7)+"-01",hasta:anterior}:
    {desde:periodo==="hoy"?hoy:periodo==="semana"?sumarDias(hoy,-6):inicio,hasta:hoy});
  const r=await informe(rango);
  const serie=evolucion(r,rango);
  const {canales,productos}=rankings(r.filas);
  const mejor=productos.filter(g=>g.hora!=null && g.hora>0).sort((a,b)=>b.hora!-a.hora!)[0];
  const debajo=[...new Set(r.filas.filter(x=>x.venta>0).flatMap(({p})=>p.items.filter(i=>i.impresion &&
    netoCanal(i.precio*(1-p.descuento),p.condiciones??VENTA_DIRECTA).neto <
    precioDirecto({impresion:i.impresion,insumos:i.insumos??0},taller.multObjetivo)*0.99).map(i=>i.descripcion)))];
  const comparables=r.filas.filter(x=>x.venta && x.p.reserva!=null && !x.incompletas);
  const exceso=comparables.reduce((s,x)=>s+x.perdidas-x.p.reserva!,0);
  const costos:[string,number,string][]=[["Producción",r.produccion,"bg-brand"],["Canales",r.comercial,"bg-ink-muted"],
    ["Fallas",r.perdidas,"bg-norinde-fg"],["Gastos del taller",r.fijos,"bg-justo-fg"]];
  const total=costos.reduce((s,c)=>s+c[1],0);
  const estado=r.ganancia==null?"Faltan costos":r.pendientes?"Resultado estimado":"Después de gastos";
  const filas=r.filas.sort((a,b)=>b.fecha!.localeCompare(a.fecha!));
  return <>
    <div className="glass flex flex-wrap items-center gap-2 rounded-[24px] p-3">
      {Object.entries(periodos).map(([k,n])=><Link key={k} href={"/rentabilidad?periodo="+k}
        aria-current={periodo===k?"page":undefined} className={buttonVariants({size:"sm",variant:periodo===k?"primary":"secondary"})}>{n}</Link>)}
      <details className="min-w-0 flex-auto px-2" open={personalizado}>
        <summary className="cursor-pointer text-[13px] font-semibold text-brand-text">Personalizado</summary>
        <form action="/rentabilidad" className="mt-3 flex flex-wrap items-end gap-3">
          <input type="hidden" name="periodo" value="personalizado" />
          <Campo etiqueta="Desde" name="desde" type="date" required defaultValue={rango.desde} />
          <Campo etiqueta="Hasta" name="hasta" type="date" required defaultValue={rango.hasta} />
          <Button size="sm">Aplicar</Button>
        </form>
        {personalizado&&!fechas && <p className="mt-2 text-sm text-norinde-fg">Revisá las fechas. Se muestra este mes.</p>}
      </details>
    </div>
    <div className="grid gap-3 [overflow-wrap:anywhere] sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label="Vendido" value={dinero(r.ventas)} note={filas.filter(x=>x.p.estado==="entregado").length+" pedidos entregados"} />
      <KpiCard label="Cobrado" value={dinero(r.cobros)} note="Pagos y señas del período" />
      <KpiCard label="Por cobrar" value={dinero(r.pendiente)} note="Saldo actual de esas entregas" />
      <KpiCard label="Ganancia del taller" value={dinero(r.ganancia)} note={estado} tone={r.ganancia==null?"neutral":r.ganancia<0?"negative":"positive"} />
    </div>
    <div className="glass grid gap-4 rounded-[24px] p-5 sm:grid-cols-3">
      {[["Antes de gastos generales",dinero(r.antes)],["Margen del taller",porcentaje(r.margen)],["Ganancia por hora de máquina",dinero(r.hora)]].map(([k,v])=>
        <div key={k}><p className="text-[13px] text-ink-muted">{k}</p><p className="tabular text-xl font-semibold break-words">{v}</p></div>)}
      {!!r.pendientes && <a href="#pedidos" className="text-sm text-brand-text sm:col-span-full">{r.pendientes} sin confirmar · revisá los costos para completar la ganancia por hora →</a>}
    </div>
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel titulo="Ventas y ganancia" descripcion="Elegí una barra para ver los importes. Los pedidos cuentan al entregarlos y las cancelaciones solo suman los costos conocidos.">
        <Grafico key={rango.desde+rango.hasta} serie={serie} />
      </Panel>
      <Panel titulo="En qué se fue la plata" descripcion={r.ganancia==null?"Costos conocidos. Faltan datos para cerrar el período.":"Costos del período · "+dinero(total)}>
        <div className="mb-4 flex h-4 overflow-hidden rounded-full bg-surface-sunken">
          {costos.map(([k,n,c])=><div key={k} className={c} style={{width:(total?n/total*100:0)+"%"}}/>)}
        </div>
        {costos.map(([k,n,c])=><div key={k} className="flex flex-wrap justify-between gap-1 border-b border-line py-3 text-sm">
          <span><i className={"mr-2 inline-block size-2.5 rounded-full "+c}/>{k}</span><b className="tabular">{dinero(n)}</b>
        </div>)}
      </Panel>
      <Ranking titulo="Ganancia por canal" lista={canales} nota="Entregas con costos conocidos, antes de gastos generales."/>
      <Ranking titulo="Productos más rentables" lista={productos} nota="En pedidos mixtos se reparten ganancia y tiempo según el importe vendido. Los trabajos sin producto se agrupan por nombre."/>
      <Panel titulo="Fallas registradas" descripcion="Por fecha de la falla, incluso de pedidos abiertos. En la ganancia, la pérdida se descuenta una sola vez al cerrar el pedido.">
        <Grafico key={rango.desde+rango.hasta} serie={serie} fallas />
      </Panel>
      <Panel titulo="Para revisar" descripcion="Según las entregas de este período y el objetivo actual del taller.">
        <div className="flex flex-col gap-3 text-sm break-words">
          {!!debajo.length && <Link href="/catalogo" className="rounded-lg bg-justo-bg p-3 text-justo-fg">Revisá precios por debajo del objetivo · {debajo.slice(0,3).join(", ")} →</Link>}
          {exceso>0 && <a href="#pedidos" className="rounded-lg bg-norinde-bg p-3 text-norinde-fg">Las fallas superaron la reserva conocida en {dinero(exceso)}. Revisá los pedidos afectados →</a>}
          {mejor && <p><b>{mejor.nombre}</b> dejó más por hora de máquina · {dinero(mejor.hora)}/h.</p>}
          {canales.length>1 && <p><b>{canales[0].nombre}</b> tuvo la mayor ganancia acumulada · {dinero(canales[0].ganancia)}. Compará también el margen por venta.</p>}
          {!mejor && canales.length<=1 && !debajo.length && exceso<=0 && <p>Confirmá los tiempos y costos de los pedidos para comparar su rendimiento.</p>}
          <Link href="/calculadora" className="font-semibold text-brand-text">Simular una ganancia por unidad →</Link>
        </div>
      </Panel>
    </div>
    <Panel id="pedidos" titulo="Pedidos del período" descripcion="Abrí una ficha para ver las diferencias con el presupuesto o completar los costos reales.">
      {!filas.length && <p className="text-sm">No hubo entregas ni cancelaciones en estas fechas.</p>}
      {filas.map(x=><Link key={x.p.id} href={"/pedidos/"+x.p.id+"#rentabilidad"} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3 text-sm hover:text-brand-text">
        <span className="min-w-0 break-words"><b>N.º {x.p.numero} · {x.p.items[0]?.descripcion??x.p.canal}</b>
          <span className="block text-xs text-ink-muted">{formatFecha(x.fecha!)} · {x.p.canal}{x.p.estado==="cancelado"?" · Cancelado":""}</span></span>
        <span className="tabular">{x.confirmado?"Ganancia":x.ganancia==null?"Incompleto":"Estimado"} <b>{dinero(x.ganancia)}</b> →</span>
      </Link>)}
    </Panel>
    <Gastos gastos={r.gastos} rango={rango} hoy={hoy}/>
  </>;
}
