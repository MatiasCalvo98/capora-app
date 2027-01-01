import { useState } from "react";
import { Globe2, MapPin } from "lucide-react";
import type { Zona } from "@/lib/presencia";
import s from "./vivo.module.css";

const nombres=new Intl.DisplayNames(["es-AR"],{type:"region"});
const sudamerica=new Set(["AR","BO","BR","CL","CO","EC","FK","GF","GY","PE","PY","SR","UY","VE"]);
const vistas=[
  {titulo:"Mundo",x:0,y:0,w:360,h:180},
  {titulo:"Sudamérica",x:86,y:73,w:76,h:77},
  {titulo:"Argentina",x:98,y:106,w:42,h:44},
];
const pais=(codigo:string|null)=>codigo?nombres.of(codigo)??codigo:"Sin ubicación";
const clave=(p:Zona)=>[p.pais,p.lat,p.lon].join("/");
const etiqueta=(p:Zona)=>pais(p.pais)+" · "+p.n+(p.n===1?" activo":" activos");

export function MapaVivo({zonas}:{zonas:Zona[]}){
  const [vista,elegir]=useState(0);
  const [elegida,marcar]=useState("");
  const {x,y,w,h}=vistas[vista];
  const region=zonas.filter(p=>vista===0||(vista===1?sudamerica.has(p.pais??""):p.pais==="AR"));
  const visibles=region.filter(p=>p.lat!==null&&p.lon!==null&&p.lon+180>=x&&p.lon+180<=x+w&&90-p.lat>=y&&90-p.lat<=y+h);
  const punto=visibles.find(p=>clave(p)===elegida);
  const totales=new Map<string,number>();
  for(const p of region)totales.set(pais(p.pais),(totales.get(pais(p.pais))??0)+p.n);
  const regiones=[...totales].sort((a,b)=>b[1]-a[1]);
  const sinPunto=region.filter(p=>p.lat===null||p.lon===null).reduce((a,p)=>a+p.n,0);
  const zoom=w/360;
  return <section className={"glass "+s.panel}>
    <div className={s.encabezado}><h2><Globe2 size={19}/>Conexiones activas</h2>
      <div className={s.selector}>{vistas.map((v,i)=><button key={i} aria-pressed={vista===i} onClick={()=>{elegir(i);marcar("");}}>{v.titulo}</button>)}</div>
    </div>
    <div className={s.mapa}>
      <svg role="group" aria-label="Zonas aproximadas de actividad" viewBox={[x,y,w,h].join(" ")} width="100%" height="100%">
        <defs>
          <mask id="tierra" maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="180" style={{maskType:"alpha"}}>
            <image href="/tierra.svg" width="360" height="180"/>
          </mask>
          <pattern id="puntos" patternUnits="userSpaceOnUse" width={2*zoom} height={2*zoom}>
            <circle cx={zoom} cy={zoom} r={.77*zoom} fill="var(--brand-text)" opacity=".53"/>
          </pattern>
        </defs>
        <g mask="url(#tierra)" pointerEvents="none"><rect width="360" height="180" fill="var(--brand)" opacity=".1"/>
          <rect width="360" height="180" fill="url(#puntos)"/></g>
        {visibles.slice().reverse().map(p=>{
          const k=clave(p);
          const r=(2+Math.min(4,Math.sqrt(p.n)))*zoom*(vista===0?1:1.65);
          return <g key={k} role="button" tabIndex={0} aria-label={etiqueta(p)} aria-pressed={punto===p}
            className={s.punto} transform={`translate(${180+p.lon!} ${90-p.lat!})`}
            onClick={()=>marcar(punto===p?"":k)} onKeyDown={e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();marcar(punto===p?"":k);}}}>
            <title>{etiqueta(p)}</title>
            <circle r={r*2.6} fill="var(--brand)" opacity=".23" pointerEvents="none"/>
            <circle r={r*1.65} fill="var(--brand)" opacity=".48"/>
            <circle r={r} fill={punto===p?"var(--alert)":"var(--brand)"} stroke="var(--ink)" strokeWidth={zoom*.7}/>
          </g>;
        })}
      </svg>
      {!visibles.length&&<span className={s.vacio}>Sin puntos en esta vista</span>}
    </div>
    <div className={s.detalle} aria-live="polite"><MapPin size={14} className="shrink-0"/><span>{punto?etiqueta(punto)+" · Zona aproximada":
      "Ubicación aproximada · "+visibles.length+(visibles.length===1?" zona visible":" zonas visibles")}{sinPunto>0&&" · "+sinPunto+" sin coordenadas"}</span></div>
    <div className={s.paises}>{regiones.map(([nombre,n])=><span key={nombre}>{nombre} <b>{n}</b></span>)}</div>
  </section>;
}
