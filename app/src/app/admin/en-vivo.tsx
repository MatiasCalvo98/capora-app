import { useEffect, useRef, useState } from "react";
import { Activity, ArrowUpRight, Bell, BellOff, ChartNoAxesColumn, CreditCard, Megaphone, Pause, Play, Radio, RefreshCw } from "lucide-react";
import { secciones, tiempo, type SeccionViva, type Vivo } from "@/lib/presencia";
import { eventos } from "./datos";
import { MapaVivo } from "./mapa-vivo";
import { useVivo } from "./usar-vivo";
import s from "./vivo.module.css";

const acciones:Record<string,string>={...eventos,checkout:"Inició el pago de Pro",alta:"Confirmó su cuenta",
  cotizacion:"Hizo una cotización",calculadora:"Calculó una pieza",pago:"Se acreditó una cuota Pro"};
const formato=new Intl.DateTimeFormat("es-AR",{timeZone:"America/Argentina/Buenos_Aires",timeStyle:"medium"});
function descripcion(tipo:string){
  const pagina=tipo.slice(6);
  if(tipo.startsWith("vista_")&&Object.hasOwn(secciones,pagina))return "Abrió "+secciones[pagina as SeccionViva];
  return acciones[tipo]??"Actividad";
}
function sonar(ctx:AudioContext,pago:boolean){
  const tono=ctx.createOscillator(),volumen=ctx.createGain(),inicio=ctx.currentTime;
  tono.frequency.value=pago?880:660;
  volumen.gain.setValueAtTime(.06,inicio);
  volumen.gain.exponentialRampToValueAtTime(.0001,inicio+.32);
  tono.connect(volumen).connect(ctx.destination);
  tono.start();tono.stop(inicio+.34);
}

export function EnVivo(){
  const [pausa,pausar]=useState(false);
  const {datos:d,error,actualizar}=useVivo<Vivo>("",pausa);
  const [sonido,activar]=useState(false);
  const [aviso,avisar]=useState("");
  const audio=useRef<AudioContext|null>(null);
  const anterior=useRef<string|null>(null);
  const [filtro,elegir]=useState("todo");
  useEffect(()=>()=>{void audio.current?.close();},[]);
  useEffect(()=>{
    if(!d)return;
    const previo=anterior.current;
    anterior.current=d.fecha;
    if(!previo)return;
    const pagos=d.ultimoPago&&Date.parse(d.ultimoPago)>Date.parse(previo);
    const alta=d.ultimaAlta&&Date.parse(d.ultimaAlta)>Date.parse(previo);
    if(!pagos&&!alta)return;
    if(sonido&&audio.current?.state==="running")sonar(audio.current,!!pagos);
    const t=setTimeout(()=>avisar([alta?"Nueva cuenta confirmada":"",pagos?"Se acreditó una cuota Pro":""].filter(Boolean).join(" · ")),0);
    return ()=>clearTimeout(t);
  },[d,sonido]);
  useEffect(()=>{
    if(!aviso)return;
    const timer=setTimeout(()=>avisar(""),7000);
    return ()=>clearTimeout(timer);
  },[aviso]);
  async function alternar(){
    if(sonido){activar(false);return;}
    try{
      const ctx=audio.current??=new AudioContext();
      await ctx.resume();
      activar(true);sonar(ctx,false);
    }catch{avisar("Este navegador no pudo habilitar el sonido.");}
  }
  const lista=d?.actividad.filter(r=>filtro==="todo"||["alta","pago","checkout"].includes(r.tipo));
  return <>
    <div className={s.encabezado}>
      <div className={s.detalle}><Radio size={17} className="text-brand-text"/>
        {error?"Sin conexión":!d?"Consultando…":(pausa?"En pausa":"Cada 15 s")+" · "+formato.format(new Date(d.fecha))}
      </div>
      <div className={s.acciones}>
        <button aria-pressed={sonido} onClick={alternar}>{sonido?<Bell size={15}/>:<BellOff size={15}/>}Sonido</button>
        <button disabled={!d} aria-pressed={pausa} onClick={()=>pausar(!pausa)}>{pausa?<Play size={15}/>:<Pause size={15}/>}{pausa?"Reanudar":"Pausar"}</button>
        <button aria-label="Actualizar en vivo" onClick={()=>{pausar(false);actualizar();}}><RefreshCw size={15}/></button>
      </div>
    </div>
    {aviso&&<p role="status" className="rounded-xl bg-rinde-bg p-3 text-sm text-brand-text">{aviso}</p>}
    {error&&<p role="alert" className="text-sm text-ink-muted">{error}</p>}
    {d&&<>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([
          ["Conectados",d.conectados,d.inactivos+" sin interacción reciente"],
          ["Visitantes",d.visitantes,"Activos sin iniciar sesión"],
          ["Talleres activos",d.talleres,"Con actividad reciente"],
          ["Pagos iniciados",d.checkout,"Pendientes · Últimos 15 min"],
        ] as const).map(([titulo,n,nota],i)=><div className="glass min-w-0 rounded-3xl p-4 sm:p-5" key={titulo}>
          <p className="text-sm font-medium">{titulo}</p>
          <p className={"my-2 text-4xl font-semibold tracking-tight tabular-nums "+(i===0?"text-brand-text":"")}>{n}</p>
          <p className="text-xs text-ink-muted">{nota}</p>
        </div>)}
      </div>
      <div className="grid min-w-0 gap-5 lg:grid-cols-[1.55fr_1fr]">
        <MapaVivo zonas={d.mapa}/>
        <section className={"glass "+s.panel}>
          <div className={s.encabezado}><h2><Activity size={18}/>Actividad</h2>
            <div className={s.selector}>
              <button aria-pressed={filtro==="todo"} onClick={()=>elegir("todo")}>Todo</button>
              <button aria-pressed={filtro==="altas"} onClick={()=>elegir("altas")}>Altas y pagos</button>
            </div>
          </div>
          <p className="mt-2 text-xs text-ink-muted">Últimos 15 min · Hasta 40 movimientos</p>
          <ol className="mt-3 max-h-[408px] divide-y divide-line overflow-y-auto pr-2">
            {lista?.map((r,i)=>{
              const conversion=["pago","alta","checkout"].includes(r.tipo);
              return <li className="flex items-center gap-3 py-3" key={r.fecha+r.tipo+i}>
                <span className={"rounded-full p-2 "+(conversion?"bg-rinde-bg text-brand-text":"bg-surface-sunken text-ink-muted")}>
                  {r.tipo==="pago"?<CreditCard size={15}/>:<ArrowUpRight size={15}/>}</span>
                <div className="min-w-0 flex-1"><p className="text-sm font-medium">{descripcion(r.tipo)}</p>
                  <p className="truncate text-xs text-ink-muted">{r.nombre??(conversion?"Capora":"Visitante")}</p></div>
                <time dateTime={r.fecha} title={formato.format(new Date(r.fecha))} className="text-xs text-ink-muted">{tiempo(r.fecha,Date.parse(d.fecha))}</time>
              </li>;
            })}
          </ol>
          {!lista?.length&&<p className="my-10 text-center text-sm text-ink-muted">Todavía no hay movimientos en esta vista.</p>}
        </section>
      </div>
      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <section className={"glass "+s.panel}><h2><ChartNoAxesColumn size={19}/>Embudo en vivo</h2>
          <p className="my-3 text-xs text-ink-muted">Personas activas por etapa ahora. Cada barra muestra una sección distinta.</p>
          {([
            ["Portada",d.secciones.portada??0],["Calculadora pública",d.secciones.cotizar??0],
            ["Registro",d.secciones.registro??0],["Primeros pasos",d.secciones.empezar??0],["Mi plan",d.secciones.plan??0],
          ] as const).map(([label,n])=><div key={label} className="my-3">
            <div className="flex justify-between text-sm"><span>{label}</span><b>{n}</b></div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-sunken"><div className="h-full rounded-full bg-brand transition-all" style={{width:(100*n/Math.max(1,d.conectados-d.inactivos))+"%"}}/></div>
          </div>)}
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4 text-sm"><span className="text-ink-muted">En 15 min</span><b>{d.altas} {d.altas===1?"alta":"altas"}</b><b>{d.pagos} {d.pagos===1?"cuota":"cuotas"} Pro</b></div>
        </section>
        <section className={"glass "+s.panel}><h2><Megaphone size={18}/>Campañas activas</h2>
          <p className="mt-3 mb-4 text-xs text-ink-muted">Última campaña etiquetada de la sesión · Hasta 12 orígenes por actividad</p>
          {d.fuentes.map(({origen,campana,anuncio,n},i)=><div key={i} className="flex items-center justify-between gap-4 border-t border-line py-3 text-sm">
            <div className="min-w-0 break-words"><b>{anuncio||campana||origen||"Sin atribución"}</b>
              <p className="text-xs text-ink-muted">{[origen,anuncio?campana:null].filter(Boolean).join(" · ")||"Sin origen identificado"}</p></div><b className="text-lg text-brand-text">{n}</b>
          </div>)}
          {!d.fuentes.length&&<p className="my-10 text-center text-sm text-ink-muted">Sin visitas activas en este momento.</p>}
        </section>
      </div>
      <details className="text-xs leading-5 text-ink-muted">
        <summary className="cursor-pointer font-medium text-ink">Cómo se mide la actividad</summary>
        <p>Se cuenta una vez cada cuenta o sesión anónima con una pestaña visible en los últimos 75 segundos. Tras dos minutos sin interacción sigue conectada, pero deja de contar como activa. Una persona puede usar distintos navegadores. Varias cuentas pueden pertenecer al mismo taller.</p>
        <p>Las ubicaciones son aproximadas y el mapa excluye conexiones sin coordenadas. La estimación respeta las preferencias de privacidad del navegador. Las secciones del embudo no son conversiones acumuladas. Para seguir una cohorte usá Crecimiento.</p>
        <p>Los inicios de pago son contratos nuevos pendientes de Mercado Pago. Desconocemos si la persona sigue en la página externa. La actividad combina aperturas recientes y primeras acciones del día. El sonido avisa altas confirmadas y cuotas acreditadas mientras esta vista está abierta.</p>
      </details>
    </>}
  </>;
}
