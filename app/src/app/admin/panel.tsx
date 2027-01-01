"use client";

import { useEffect, useState, useTransition } from "react";
import { EnVivo } from "./en-vivo";
import { Activity, ArrowUpRight, Building2, CreditCard, LayoutGrid, Radio, RefreshCw, ScrollText, Users, TrendingUp } from "lucide-react";
import { Crecimiento } from "./crecimiento";
import { resumen } from "./acciones";
import { fecha, type Resumen, type Seccion } from "./datos";
import { Actividad, Inicio, Suscripciones } from "./indicadores";
import { Directorio } from "./directorio";

const secciones=[
  ["resumen","Resumen",LayoutGrid],["vivo","En vivo",Radio],["usuarios","Usuarios",Users],["talleres","Talleres",Building2],
  ["suscripciones","Suscripciones",CreditCard],["actividad","Actividad",Activity],["auditoria","Auditoría",ScrollText],
  ["crecimiento","Crecimiento",TrendingUp],
] as const;

export function Panel({inicial,preview}:{inicial:Resumen;preview:boolean}){
  const [datos,actualizar]=useState(inicial);
  const [seccion,elegir]=useState<Seccion>("resumen");
  const [filtro,filtrar]=useState("");
  const [error,avisar]=useState(false);
  const [pendiente,iniciar]=useTransition();
  const dias=datos.serie.length;
  useEffect(()=>{
    const leer=()=>{if(location.hash==="#vivo")elegir("vivo");};
    leer();
    window.addEventListener("hashchange",leer);
    return ()=>window.removeEventListener("hashchange",leer);
  },[]);
  function abrir(destino:Seccion,valor=""){
    history.replaceState(history.state,"",location.pathname+location.search+(destino==="vivo"?"#vivo":""));
    elegir(destino);filtrar(valor);
  }
  function cargar(n:number){
    iniciar(async()=>{
      const r=await resumen(n).catch(()=>null);
      avisar(!r);
      if(r) actualizar(r);
    });
  }
  return <main className="grid min-w-0 gap-5">
    <div className="flex flex-wrap items-end justify-between gap-5 pt-8 sm:pt-12">
      <div>
        <p className="mb-2 font-mono text-xs font-semibold tracking-[.13em] text-brand-text uppercase">
          Plataforma {preview?"· Demo local":"· Acceso privado"}</p>
        <h1 className="text-[36px] leading-none font-semibold tracking-[-.055em] sm:text-[52px]">{seccion==="resumen"?"Vista general":secciones.find(([k])=>k===seccion)?.[1]}</h1>
      </div>
      {seccion!=="vivo"&&<div className="glass-strong flex items-center gap-1 rounded-full p-1.5" aria-label="Período">
        {[7,30,90].map(n=><button key={n} aria-pressed={dias===n} disabled={pendiente} onClick={()=>cargar(n)}
          className="rounded-full px-3 py-2 text-[13px] font-medium text-ink-muted hover:text-ink aria-pressed:bg-action aria-pressed:text-on-action">{n} días</button>)}
        <button disabled={pendiente} aria-label="Actualizar datos" title={fecha(datos.fecha,true)} className="px-3" onClick={()=>cargar(dias)}><RefreshCw size={16} className={pendiente?"animate-spin":""}/></button>
      </div>}
    </div>
    <nav aria-label="Administración" className="glass-strong grid min-w-0 grid-cols-2 gap-1 rounded-2xl p-1.5 min-[380px]:grid-cols-4 lg:flex lg:w-fit lg:rounded-full">
      {secciones.map(([k,label,Icono])=><button key={k} aria-pressed={k===seccion} onClick={()=>abrir(k)}
        className="flex items-center justify-center gap-1.5 rounded-xl px-0 py-2.5 text-[11px] font-medium text-ink-muted transition-colors hover:text-ink aria-pressed:bg-rinde-bg aria-pressed:text-brand-text sm:text-xs md:rounded-full lg:px-2 lg:text-[13px] xl:px-4">
        <Icono size={16} className="hidden sm:block"/>{label}
      </button>)}
    </nav>
    {error&&<p role="alert">No pudimos actualizar los datos. Revisá tu conexión y volvé a ingresar.</p>}
    {seccion==="vivo"?<EnVivo/>:seccion==="crecimiento"?<Crecimiento dias={dias} version={datos.fecha} preview={preview} alCambiar={()=>cargar(dias)}/>:
      seccion==="resumen"?<Inicio datos={datos} abrir={abrir}/>:seccion==="actividad"?<Actividad datos={datos}/>:
      seccion==="suscripciones"?<Suscripciones datos={datos} abrir={abrir}/>:
      <Directorio key={seccion+filtro} version={datos.fecha} vista={seccion} inicial={filtro} dias={dias} alCambiar={()=>cargar(dias)}/>}
    <footer className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
      <span>{seccion!=="vivo"&&"Actualizado el "+fecha(datos.fecha,true)+" · "}Hora de Argentina</span>
      {preview&&<span className="flex items-center gap-2">Datos ficticios · Sin cobros reales <ArrowUpRight size={14}/></span>}
    </footer>
  </main>;
}
