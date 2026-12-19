import { ArrowUpRight, Building2, CreditCard, Store, Users } from "lucide-react";
import { formatARS } from "@/lib/format";
import { precioPro } from "@/lib/suscripcion";
import { porcentaje, eventos, type Resumen, type Seccion } from "./datos";
import { Grafico } from "./grafico";

type Datos={datos:Resumen; abrir:(seccion:Seccion,filtro?:string)=>void};
const tarjeta="glass min-w-0 rounded-3xl p-5 sm:p-6";
const titulo="text-xl font-semibold tracking-[-.03em]";
export function Valores({items}:{items:[string,string|number][]}){
  return <dl className="divide-y divide-line">
    {items.map(([k,v])=><div className="flex items-center justify-between gap-3 py-3 text-sm" key={k}>
      <dt className="text-ink-muted">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd>
    </div>)}
  </dl>;
}

export function Inicio({datos:d,abrir}:Datos){
  const n=d.serie.length;
  const planes=["Beta","Pago","Prueba","Cortesía","Maker"];
  const colores=["var(--brand)","var(--ink)","var(--capa-4)","var(--alert)","var(--ink-muted)"];
  return <>
    <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
      {([
        ["Usuarios",d.usuarios,"+"+d.altas+" en "+n+" días",Users,"usuarios",""],
        ["Talleres",d.talleres,d.uso.talleres+" activos en "+n+" días",Building2,"talleres",""],
        ["Tiendas",d.tiendas,d.publicados+" piezas publicadas",Store,"talleres","tienda"],
        ["MRR",formatARS(d.facturacion.mrr),d.facturacion.pagas+" planes pagos",CreditCard,"suscripciones",""],
      ] as const).map(([k,v,nota,Icono,seccion,filtro])=>
        <button className="glass-strong group grid min-w-0 gap-2 rounded-3xl p-4 text-left transition-transform hover:-translate-y-0.5 sm:p-6" key={k} onClick={()=>abrir(seccion,filtro)}>
          <span className="flex items-center gap-2 text-[13px] font-medium"><Icono size={17} className="text-brand-text"/>{k}
            <ArrowUpRight size={16} className="ml-auto text-ink-muted group-hover:text-brand-text"/></span>
          <strong className="break-all text-3xl font-semibold tracking-[-.055em] sm:text-[40px] sm:leading-tight">{v}</strong>
          <span className="text-xs text-ink-muted sm:text-[13px]">{nota}</span>
        </button>)}
    </div>
    <div className="grid min-w-0 gap-5 lg:grid-cols-[1.85fr_1fr]">
      <Grafico serie={d.serie}/>
      <section className={tarjeta}>
        <h2 className={titulo}>Acceso por plan</h2>
        <p className="mt-1 text-sm text-ink-muted">Distribución actual de los talleres</p>
        <div className="my-6 flex h-3 overflow-hidden rounded-full bg-surface-sunken">
          {planes.map((p,i)=><div key={p} style={{background:colores[i],width:100*(d.planes[p]??0)/(d.talleres||1)+"%"}}/>)}
        </div>
        <div className="divide-y divide-line">
          {planes.map((p,i)=><button key={p} onClick={()=>abrir("talleres",p)}
            className="flex w-full items-center gap-3 py-3 text-sm hover:text-brand-text">
            <span className="size-2.5 rounded-full" style={{background:colores[i]}}/>
            {p==="Pago"?"Pro pago":p==="Beta"?"Pro beta":p}
            <span className="ml-auto text-xs text-ink-muted">{porcentaje(d.planes[p]??0,d.talleres)}</span>
            <b className="min-w-7 text-right font-semibold">{d.planes[p]??0}</b>
          </button>)}
        </div>
      </section>
    </div>
    <div className="grid gap-5 md:grid-cols-2">
      <section className={tarjeta}><h2 className={titulo}>Uso de Capora</h2>
        <Valores items={[["Usuarios activos hoy",d.uso.hoy],["Últimos 7 días",d.uso.semana],["Últimos 30 días",d.uso.mes]]}/>
        <button className="text-sm text-brand-text" onClick={()=>abrir("talleres","inactivo")}>{d.talleres-d.uso.talleres} talleres sin actividad en {n} días →</button>
      </section>
      <section className={tarjeta}><h2 className={titulo}>Trabajo en los talleres</h2>
        <Valores items={[["Productos activos",d.productos],["Impresoras vinculadas a Connect",d.conexiones],["Presupuestos en "+n+" días",d.presupuestos],["Pedidos en "+n+" días",d.pedidos]]}/>
      </section>
    </div>
  </>;
}

export function Suscripciones({datos:d,abrir}:Datos){
  const f=d.facturacion, n=d.serie.length;
  return <>
    <div className="grid gap-5 md:grid-cols-2">
      <section className={tarjeta}>
        <h2 className={titulo}>Ingresos recurrentes</h2>
        <p className="my-3 text-4xl font-semibold tracking-tight">{formatARS(f.mrr)} <span className="text-sm text-ink-muted">por mes</span></p>
        <Valores items={[["ARR · anualizado",formatARS(f.mrr*12)],["Promedio por taller pago",f.pagas?formatARS(f.mrr/f.pagas):"—"],
          ["Talleres con pago recurrente",f.pagas],["Conversión a pago",porcentaje(f.pagas,d.talleres)],["Bajas sobre activos al inicio · "+n+" días",porcentaje(d.bajas.perdidos,d.bajas.base)]]}/>
        <p className="text-xs text-ink-muted">Las bajas incluyen contratos pausados que siguen sin renovar al cierre.</p>
      </section>
      <section className={tarjeta}>
        <h2 className={titulo}>Lanzamiento de Pro</h2>
        <p className="my-3 text-4xl font-semibold tracking-tight text-brand-text">{f.fundadores} <span className="text-sm text-ink-muted">de 100 talleres fundadores</span></p>
        <p className="text-sm leading-6 text-ink-muted">El cupo se reserva al iniciar el pago. Solo contamos como fundadores a los talleres que pagaron la primera cuota promocional.</p>
        <Valores items={[["En prueba de 14 días",d.planes.Prueba??0],["Precio regular",formatARS(precioPro(false))],["Precio fundador",formatARS(precioPro(true))],["Talleres referidos",f.referidos]]}/>
      </section>
      <section className={tarjeta}>
        <h2 className={titulo}>Renovación actual</h2>
        {([["cancelado","Canceladas",f.canceladas],["pausado","Pausadas",f.pausadas],["pendiente","Pendientes",f.pendientes]] as const).map(([k,l,v])=>
          <button key={k} className="flex w-full items-center gap-3 border-b border-line py-3 text-sm hover:text-brand-text" onClick={()=>abrir("talleres",k)}>
            {l}<strong className="ml-auto">{v}</strong><ArrowUpRight size={16}/>
          </button>)}
        <button className="mt-4 text-sm text-brand-text" onClick={()=>abrir("talleres")}>Gestionar planes por taller →</button>
      </section>
      <section className={tarjeta}><h2 className={titulo}>Cobros en {n} días</h2>
        <Valores items={[["Cuotas cobradas sin reintegro",d.pagos.cantidad],["Importe de esas cuotas",formatARS(d.pagos.neto)],
          ["Cuotas reintegradas",d.pagos.reintegros],["Altas de contrato fallidas",d.fallidos]]}/>
      </section>
    </div>
    <p className="text-sm text-ink-muted">Importes en pesos argentinos. El guion indica que todavía no hay base de cálculo.</p>
  </>;
}

export function Actividad({datos:d}:{datos:Resumen}){
  const e=d.eventos;
  return <>
    <div className="grid gap-5 md:grid-cols-2">
      <section className={tarjeta}><h2 className={titulo}>Adquisición · {d.serie.length} días</h2>
        <Valores items={[["Sesiones públicas",e.visita??0],["Cotizaron sin cuenta",e.cotizacion??0],["Eligieron continuar",e.continuar??0],["Cuentas creadas",d.altas],["Usuarios activos",d.uso.usuarios]]}/>
        <p className="text-xs leading-5 text-ink-muted">Cada etapa cuenta sesiones o cuentas únicas en el período. También se puede entrar directamente al registro.</p>
      </section>
      <section className={tarjeta}><h2 className={titulo}>Uso por función</h2>
        <div className="my-3 flex justify-between text-xs text-ink-muted"><span>Usuarios</span><span>Primera vez / Total</span></div>
        {Object.entries(eventos).filter(([k])=>k!=="actividad").map(([k,label])=>
          <div key={k} className="flex justify-between gap-2 py-1.5 text-sm"><span>{label}</span>
            <span className="tabular-nums"><b className="font-medium text-brand-text">{d.primeros[k]??0}</b> / {e[k]??0}</span></div>)}
        <p className="mt-3 text-xs text-ink-muted">Primera vez desde que empezó la medición.</p>
      </section>
    </div>
    <section className={tarjeta}><h2 className={titulo}>Campañas de origen</h2>
      <p className="mb-5 mt-1 text-sm text-ink-muted">Hasta 20 fuentes por sesiones. Las altas se vinculan a la visita inicial durante 24 horas.</p>
      {d.campanas.length===0?<p>Sin visitas en este período.</p>:d.campanas.map(c=>
        <div key={JSON.stringify(c)} className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-4 text-sm">
          <div className="min-w-0 break-all"><strong>{c.origen}</strong><div className="text-xs text-ink-muted">{[c.medio,c.campana].filter(Boolean).join(" · ")||"Sin campaña"}</div></div>
          <div className="flex flex-wrap gap-5">{[["Sesiones",c.visitas],["Cotizaron",c.cotizaciones],["Altas",c.altas],["Conversión",porcentaje(c.altas,c.visitas)]].map(([k,v])=>
            <div key={k} className="text-right sm:min-w-20"><div className="text-xs text-ink-muted">{k}</div>{v}</div>)}</div>
        </div>)}
    </section>
  </>;
}
