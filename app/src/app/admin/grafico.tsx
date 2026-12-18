import { useState } from "react";
import type { Dia } from "./datos";

const series={activos:"Activos",altas:"Altas",visitas:"Visitas"};
type Serie=keyof typeof series;
const fechaCorta=(dia:string)=>new Date(dia+"T12:00:00Z").toLocaleDateString("es-AR",{day:"numeric",month:"short",timeZone:"UTC"});

export function Grafico({serie}:{serie:Dia[]}){
  const [campo,elegir]=useState<Serie>("activos");
  const [punto,marcar]=useState<number|null>(null);
  const ultimo=serie.length-1;
  const i=Math.min(punto??ultimo,ultimo);
  const tope=Math.ceil(Math.max(1,...serie.map(d=>d[campo]))/4)*4;
  const x=(n:number)=>n*1000/ultimo;
  const y=(n:number)=>200-200*serie[n][campo]/tope;
  // Curvas entre vecinos, sin superar los valores observados.
  const linea=serie.map((_,n)=>{
    const medio=x(n-.5);
    return n?"C"+medio+" "+y(n-1)+" "+medio+" "+y(n)+" "+x(n)+" "+y(n):"M0 "+y(0);
  }).join(" ");
  return <section className="glass grid min-w-0 content-between gap-5 rounded-3xl p-5 sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-semibold tracking-tight">Evolución diaria</h2>
      <div className="flex gap-1 rounded-full bg-surface-sunken p-1">
        {(Object.keys(series) as Serie[]).map(k=><button key={k} onClick={()=>elegir(k)} aria-pressed={campo===k}
          className="rounded-full px-3 py-1.5 text-xs text-ink-muted aria-pressed:bg-surface aria-pressed:text-brand-text">{series[k]}</button>)}
      </div>
    </div>
    <div className="flex items-baseline gap-3 text-sm text-ink-muted">
      <strong className="text-3xl font-semibold tracking-tight text-brand-text">{serie[i][campo]}</strong>
      <span>{campo==="activos"?"usuarios activos":campo==="altas"?"registros":"sesiones"} · {fechaCorta(serie[i].dia)}</span>
    </div>
    <div className="relative my-2 ml-8 mr-2 h-44">
      {[0,1,2,3,4].map(k=><div key={k} style={{top:k*25+"%"}} className="absolute w-full border-t border-dashed border-glass-border">
        <span className="absolute right-[102%] -translate-y-1/2 text-xs text-ink-muted">{tope*(4-k)/4}</span>
      </div>)}
      <svg viewBox="0 0 1000 200" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <defs><linearGradient id="tinta-admin" x2="0" y2="1">
          <stop stopColor="var(--brand)" stopOpacity=".33"/><stop offset="1" stopColor="var(--brand)" stopOpacity=".015"/>
        </linearGradient></defs>
        <path d={linea+" L1000 200 H0 Z"} fill="url(#tinta-admin)"/>
        <path d={linea} stroke="var(--brand)" fill="none" vectorEffect="non-scaling-stroke" strokeWidth="2.6"/>
      </svg>
      <div style={{left:x(i)/10+"%"}} className="absolute h-full border-l border-brand/50">
        <span style={{top:y(i)/2+"%"}} className="absolute size-3 -translate-1/2 rounded-full border-2 border-surface bg-brand ring-4 ring-brand/20"/>
      </div>
      <input aria-label="Explorar días" type="range" min="0" max={ultimo} value={i}
        aria-valuetext={fechaCorta(serie[i].dia)+" · "+serie[i][campo]+" "+series[campo]}
        onChange={e=>marcar(+e.target.value)}
        onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();marcar(Math.max(0,Math.min(ultimo,Math.round((e.clientX-r.left)/r.width*ultimo))));}}
        className="absolute inset-0 size-full cursor-crosshair opacity-0 focus-visible:opacity-20"/>
    </div>
    <div className="ml-6 flex justify-between text-xs text-ink-muted">
      {[0,.25,.5,.75,1].map(k=><span key={k}>{fechaCorta(serie[Math.round(k*ultimo)].dia)}</span>)}
    </div>
  </section>;
}
