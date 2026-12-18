"use client";

import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Layers, TrendingUp } from "lucide-react";
import {
  alertas, caida, cohortes, minutosHasta, perfilar, retencion, segmentos, totales, valor,
  type Medicion, type Perfil, type Segmento,
} from "@/lib/crecimiento";
import { crecimiento } from "./acciones";
import { BETA_PRO } from "@/lib/suscripcion";
import { eventos, porcentaje } from "./datos";
import { Valores } from "./indicadores";
import { Marketing } from "./marketing";
import { Ficha, type Destino } from "./ficha";
import { campo } from "./auditoria";

const caja="glass min-w-0 rounded-3xl p-5 sm:p-7";
const titulo="text-xl font-semibold tracking-[-.035em]";
const nota="mt-2 text-[13px] leading-5 text-ink-muted";
const vistas=["Conversión","Retención","Segmentos","Marketing","Oportunidades"] as const;
type Vista=typeof vistas[number];
type Props={dias:number;version:string;preview:boolean;alCambiar:()=>void};

export function Crecimiento({dias,version,preview,alCambiar}:Props){
  const [vista,ir]=useState<Vista>("Conversión");
  const [segmento,elegir]=useState<Segmento>("semana");
  const [estado,mostrar]=useState<{version:string;datos:Medicion|null}>();
  const [destino,abrir]=useState<Destino|null>(null);
  const [revision,actualizar]=useState(0);
  useEffect(()=>{
    let vigente=true;
    crecimiento(dias).catch(()=>null).then(datos=>{if(vigente)mostrar({version,datos});});
    return ()=>{vigente=false;};
  },[dias,version,revision]);
  if(estado?.version!==version)return <p role="status" className={caja}>Calculando los recorridos…</p>;
  const d=estado.datos;
  if(!d)return <section className={caja}><p role="alert">No pudimos cargar las métricas.</p>
    <button className="mt-2 text-brand-text" onClick={()=>actualizar(n=>n+1)}>Volver a intentar</button></section>;
  const lista=d.talleres.map(t=>perfilar(t,d.historial));
  const avisos=alertas(lista);
  const baja=d.historial>=2*dias?caida(totales(d),totales(d,true)):null;
  const ver=(s:Segmento)=>{elegir(s);ir("Segmentos");};
  const cantidad=avisos.length+Number(!!baja);
  return <>
    <div role="group" aria-label="Análisis" className="grid grid-cols-3 gap-x-3 gap-y-1 border-b border-line text-[13px] sm:flex sm:flex-wrap sm:gap-x-7 sm:text-sm">
      {vistas.map(v=><button key={v} aria-pressed={v===vista} onClick={()=>ir(v)}
        className="border-b-2 border-transparent py-2.5 font-medium text-ink-muted last:col-span-2 hover:text-ink aria-pressed:border-brand aria-pressed:text-brand-text">
        {v}{v==="Oportunidades"&&cantidad>0&&<span className="ml-2 rounded-full bg-rinde-bg px-2 py-1 text-xs text-brand-text">{cantidad}</span>}
      </button>)}
    </div>
    {vista==="Conversión"&&<Conversion d={d} lista={lista} ver={ver}/>}
    {vista==="Retención"&&<Retencion d={d} lista={lista}/>}
    {vista==="Segmentos"&&<section className="grid min-w-0 gap-5 lg:grid-cols-[1fr_1.55fr]">
      <div className={caja}><h2 className={titulo}>Segmentos de hoy</h2>
        <p className={nota}>Sobre {lista.length} talleres confirmados. Un taller puede pertenecer a varios grupos.</p>
        <div className="mt-4 grid gap-1">
          {(Object.keys(segmentos) as Segmento[]).map(k=><button key={k} aria-pressed={segmento===k} onClick={()=>elegir(k)}
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-surface-sunken aria-pressed:bg-rinde-bg aria-pressed:text-brand-text">
            {segmentos[k][0]}<b className="ml-auto">{lista.filter(t=>t.grupos[k]).length}</b><ChevronRight size={15}/></button>)}
        </div>
      </div>
      <Listado key={segmento} lista={lista.filter(t=>t.grupos[segmento])} abrir={abrir} nombre={segmentos[segmento][0]} texto={segmentos[segmento][1]}/>
    </section>}
    {vista==="Marketing"&&<Marketing d={d} preview={preview} recargar={()=>actualizar(n=>n+1)}/>}
    {vista==="Oportunidades"&&<>
      <div className="grid gap-5 lg:grid-cols-2">
        {!!baja&&<div className={caja}><ArrowDownRight className="text-justo-fg"/>
          <h2 className={titulo}>La conversión a cotización bajó un {baja} %</h2>
          <p className={nota}>Frente a los {dias} días anteriores. Revisá los anuncios y el origen del tráfico.</p>
          <button className="mt-4 text-sm text-brand-text" onClick={()=>ir("Marketing")}>Comparar campañas →</button>
        </div>}
        {avisos.map(a=><Listado key={a.k} lista={a.talleres} abrir={abrir} nombre={segmentos[a.k][0]} texto={a.texto}/>)}
        {!cantidad&&<div className={caja}><h2 className={titulo}>Sin oportunidades para destacar</h2>
          <p className={nota}>Podés revisar cada taller desde Segmentos.</p></div>}
      </div>
      <p className={nota}>Mostramos grupos de al menos 3 talleres. Para señalar una caída se requieren 100 visitas por período, al menos 10 sesiones con y sin cotización y una diferencia relativa de 15 % o más que supere el margen de variación estimado. El día de hoy sigue abierto.</p>
    </>}
    {destino&&<Ficha destino={destino} dias={dias} abrir={abrir} alCambiar={alCambiar}/>}
  </>;
}

function Listado({lista,nombre,texto,abrir}:{lista:Perfil[];nombre:string;texto:string;abrir:(id:Destino)=>void}){
  const [busqueda,escribir]=useState("");
  const [limite,ampliar]=useState(8);
  const filas=lista.filter(t=>t.nombre.toLowerCase().includes(busqueda.toLowerCase().trim()));
  return <div className={caja}>
    <h2 className={titulo}>{nombre} <span className="text-brand-text">· {lista.length}</span></h2>
    <p className={nota}>{texto}</p>
    {lista.length>8&&<input type="search" aria-label={"Buscar en "+nombre} className={campo+" mt-4 w-full"} value={busqueda}
      placeholder="Buscar taller" onChange={e=>{escribir(e.target.value);ampliar(8);}}/>}
    <div className="mt-3 divide-y divide-line">
      {filas.slice(0,limite).map(t=><button key={t.id} onClick={()=>abrir({taller:t.id})}
        className="flex w-full items-center gap-3 py-3.5 text-left text-sm hover:text-brand-text">
        <span className="truncate">{t.nombre}</span><span className="ml-auto rounded-full bg-rinde-bg px-3 py-1 text-xs text-brand-text">{t.plan}</span><ChevronRight size={14}/></button>)}
      {!filas.length&&<p className={nota}>Sin talleres para mostrar.</p>}
      {filas.length>limite&&<button onClick={()=>ampliar(limite+8)} className="pt-4 text-sm text-brand-text">Ver más talleres ↓</button>}
    </div>
  </div>;
}

function Conversion({d,lista,ver}:{d:Medicion;lista:Perfil[];ver:(k:Segmento)=>void}){
  const [ruta,cambiar]=useState("Pieza");
  const t=totales(d);
  const semana=lista.filter(x=>x.grupos.semana).length;
  const etapas:[string,number][]=[["Visitaron Capora",t.visitas]];
  if(ruta==="Pieza") etapas.push(["Cotizaron una pieza",t.cotizaciones],["Confirmaron su cuenta",t.registrados],["Guardaron un producto",t.productos],
    ["Presupuestaron",t.presupuestos],["Registraron un pedido",t.pedidos]);
  else etapas.push(["Confirmaron su cuenta",t.altas],ruta==="Tienda"?["Publicaron una ficha",t.tiendas]:["Vincularon Connect",t.conectados]);
  if(ruta==="Pieza"&&!BETA_PRO) etapas.push(["Pagaron Pro",t.pro]);
  const altas=lista.filter(x=>x.edad<d.dias);
  return <>
    <div className="grid min-w-0 gap-5 lg:grid-cols-[1.7fr_1fr]">
      <section className={caja}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={titulo}>Del interés al uso</h2>
          <div className="flex rounded-full bg-surface-sunken p-1">
            {["Pieza","Tienda","Connect"].map(k=><button key={k} aria-pressed={k===ruta} onClick={()=>cambiar(k)}
              className="rounded-full px-3 py-1.5 text-xs text-ink-muted aria-pressed:bg-surface aria-pressed:text-brand-text">{k}</button>)}
          </div>
        </div>
        <p className={nota}>Visitas de los últimos {d.dias} días. Cada paso requiere haber completado el anterior en orden.</p>
        <div className="mt-6 grid gap-4">
          {etapas.map(([k,n],i)=>{
            const previo=i?etapas[i-1][1]:n;
            return <div key={k}>
              <div className="mb-2 flex items-center gap-2 text-sm">
                <span className="font-mono text-xs text-ink-muted">0{i+1}</span><span>{k}</span>
                <b className="ml-auto tabular-nums">{n}</b><span className="w-16 text-right text-xs text-brand-text">{porcentaje(n,previo)}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-2.5 grow overflow-hidden rounded-full bg-surface-sunken">
                  <div className="h-full rounded-full bg-linear-to-r from-brand/50 to-brand transition-[width]" style={{width:100*n/(t.visitas||1)+"%"}}/>
                </div>
                <span className="w-16 text-right text-[11px] text-ink-muted">{i&&previo>n?"−"+(previo-n):""}</span>
              </div>
            </div>;
          })}
        </div>
        {ruta==="Pieza"&&BETA_PRO&&<div className="mt-5 flex items-center justify-between gap-2 rounded-2xl bg-surface-sunken p-3 text-[13px]"><span>Pago de Pro</span><span className="text-brand-text">Pendiente · Beta gratuita</span></div>}
        <p className={nota+" pt-2"}>La barra compara con todas las visitas. El porcentaje y la pérdida se calculan sobre el paso anterior. Las altas se atribuyen dentro de 24 horas.</p>
      </section>
      <div className="grid min-w-0 content-start gap-5">
        <button onClick={()=>ver("semana")} className="glass-strong group relative overflow-hidden rounded-3xl p-6 text-left">
          <div className="flex items-center gap-2 text-[13px] font-medium text-brand-text"><TrendingUp size={18}/>Actividad de valor<ArrowUpRight className="ml-auto" size={17}/></div>
          <div className="mt-4 text-5xl font-semibold tracking-[-.055em]">{semana} <span className="text-lg tracking-normal text-ink-muted">de {lista.length} talleres</span></div>
          <p className={nota}>Guardaron un producto, presupuestaron, registraron un pedido, publicaron o vincularon Connect en los últimos 7 días.</p>
        </button>
        <section className={caja}><h2 className={titulo}>Altas confirmadas</h2>
          <Valores items={[["Talleres nuevos en "+d.dias+" días",altas.length],["Con un primer resultado",altas.filter(x=>x.grupos.activados).length],
            ["Visitas con alta atribuida",t.altas],["De esas altas, se activaron",t.activados]]}/>
          <p className={nota}>Las altas de taller incluyen accesos directos. Las de campaña se agrupan por fecha de visita.</p>
        </section>
      </div>
    </div>
  </>;
}

function demora(n:number|null){
  if(n===null)return "Pendiente";
  if(!n)return "< 1 min";
  return n>=1440?Math.floor(n/1440)+" d "+Math.floor(n%1440/60)+" h":n>=60?Math.floor(n/60)+" h "+n%60+" min":n+" min";
}

function Retencion({d,lista}:{d:Medicion;lista:Perfil[]}){
  const grupo=lista.filter(t=>t.edad<d.dias&&t.edad<=d.historial);
  const filas=cohortes(grupo,d.hoy);
  const habituales=lista.filter(t=>t.grupos.recurrentes);
  return <>
    <div className="grid gap-4 sm:grid-cols-3">
      {[1,7,30].map(dia=>{
        const r=retencion(grupo,dia);
        return <div key={dia} className={caja}>
          <p className="text-sm font-medium">Volvieron el día {dia}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-brand-text">{r.base?porcentaje(r.vuelven,r.base):"Pendiente"}</p>
          <p className={nota}>{r.base?r.vuelven+" de "+r.base+" talleres con el día completo":"Todavía no hay días completos."}</p>
        </div>;
      })}
    </div>
    <section className={caja}>
      <h2 className={titulo}>Retención por semana de alta</h2>
      <p className={nota}>Altas confirmadas en los últimos {d.dias} días desde que hay medición. S1 incluye los días 7 a 13 desde el alta. Cada celda cuenta talleres con actividad y semana completa.</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[540px] border-separate border-spacing-1 text-center text-xs tabular-nums sm:border-spacing-2 sm:text-sm">
          <thead><tr>{["Lunes","Altas","S1","S2","S3","S4","S5","S6"].map(k=><th key={k} className="pb-2 font-medium text-ink-muted">{k}</th>)}</tr></thead>
          <tbody>{filas.map(f=><tr key={f.fecha}>
            <th className="font-medium">{f.fecha.slice(5).split("-").reverse().join("/")}</th><td>{f.total}</td>
            {f.semanas.map(({base,vuelven},i)=><td key={i} className="rounded-lg bg-surface-sunken px-2 py-2"
              style={base?{background:"color-mix(in srgb, var(--brand) "+(8+38*vuelven/base)+"%, var(--surface))"}:undefined}>
              {base?<>{porcentaje(vuelven,base)}<span className="block text-[11px]">{vuelven}/{base}</span></>:<span className="text-ink-muted" aria-label="Pendiente">—</span>}
            </td>)}
          </tr>)}</tbody>
        </table>
      </div>
      <p className={nota}>El guion indica que falta historial. Para evaluar el día 30 elegí la vista de 90 días.</p>
    </section>
    <div className="grid min-w-0 gap-5 md:grid-cols-2">
      <section className={caja}><h2 className={titulo}>Tiempo hasta el primer resultado</h2>
        <p className={nota}>Mediana entre quienes llegaron al hito. La primera se mide desde la visita y las demás desde la confirmación.</p>
        <Valores items={[["Cotización pública",demora(d.minutosPublicos)],
          ["Cotización dentro del taller",demora(minutosHasta(grupo,"calculadora"))],
          ["Producto guardado",demora(minutosHasta(grupo,"producto"))],
          ["Presupuesto creado",demora(minutosHasta(grupo,"presupuesto"))]]}/>
        <p className="mt-3 flex items-center gap-2 text-sm text-brand-text"><Layers size={18}/>{lista.filter(t=>t.reutiliza).length} talleres usaron recetas guardadas en presupuestos o pedidos en {d.dias} días.</p>
      </section>
      <section className={caja}><h2 className={titulo}>Hábitos de los recurrentes</h2>
        <p className={nota}>Sobre {habituales.length} talleres recurrentes en los últimos 14 días.</p>
        <Valores items={["calculadora","archivo",...valor].map(k=>[eventos[k],habituales.filter(t=>t.uso[k]?.some(n=>n<14)).length])}/>
      </section>
    </div>
  </>;
}
