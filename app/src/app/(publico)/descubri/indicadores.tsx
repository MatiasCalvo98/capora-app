import { useId } from "react";
import { Isotipo } from "@/components/app/isotipo";
import { formatPct } from "@/lib/format";
import a from "./movimiento.module.css";

/** El arco muestra el margen positivo sobre el precio de lista. En pérdida muestra su magnitud. */
export function Margen({ valor }: { valor: number }) {
  return <div className={a.margen} data-perdida={valor < 0} aria-label="Margen sobre el precio de lista">
    <svg viewBox="0 0 100 100" fill="none" aria-hidden>
      <circle cx="50" cy="50" r="44" stroke="var(--borde)" strokeWidth="7"/>
      <circle cx="50" cy="50" r="44" pathLength="1" strokeDasharray="1"
        strokeDashoffset={1 - Math.min(1, Math.abs(valor))}
        stroke="currentColor" strokeWidth="7" strokeLinecap="round" transform="rotate(-90 50 50)"/>
    </svg>
    {formatPct(valor)}
  </div>;
}

function Bobina() {
  return <svg viewBox="0 0 72 72" fill="none">
    <circle cx="36" cy="36" r="34" stroke="var(--ink-muted)" strokeOpacity=".6" fill="var(--surface-sunken)"/>
    {Array.from({ length: 9 }, (_, i) =>
      <circle key={i} cx="36" cy="36" r={12 + i * 2.35} strokeWidth="1.9" stroke="currentColor"/>)}
    <circle cx="36" cy="36" r="7" strokeWidth="2" stroke="var(--ink-subtle)"/>
    {[0,120,240].map(grados => <path key={grados} transform={`rotate(${grados} 36 36)`}
      d="M30 27 L33 4 L39 4 L42 27 Z" fill="var(--surface-sunken)"/>)}
  </svg>;
}

function Impresion({avance}:{avance:number}) {
  const id = useId();
  const altura = 62 * avance / 100;
  const perfil = "M32 82 C13 46 49 41 32 20 H68 C51 41 87 46 68 82 Z";
  return <div className={a.impresion}>
    <svg viewBox="0 0 100 94" aria-hidden>
      <defs>
        <clipPath id={id}><path d={perfil}/></clipPath>
      </defs>
      <path d={perfil} fill="var(--violeta)" stroke="currentColor" strokeDasharray="2 3"/>
      <g clipPath={"url(#"+id+")"}>
        <g className={a.capas} style={{transform:"translateY("+(-altura)+"px)"}}>
          <rect x="24" y="82" width="52" height="64" fill="currentColor"/>
          {Array.from({length:21},(_,i)=><path key={i} d={"M24 "+(83+i*3)+"h52"} stroke="var(--surface)" opacity=".38"/>)}
        </g>
      </g>
      <g className={a.capas} style={{transform:"translateY("+ (avance===100?14:82-altura)+"px)"}}>
        <path d="M8 -9 H92" stroke="currentColor" opacity=".32" strokeWidth="3"/>
        <path className={avance<100?a.cabezal:undefined} d="M40 -14 H60 V-5 H54 L50 0 L46 -5 H40 Z" fill="var(--ink)"/>
      </g>
      <path d="M14 85 H86" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>
    </svg>
    <div>Capora Connect
      <div className={a.medidor}><i style={{width:avance+"%"}}/></div>
    </div>
  </div>;
}

// Representaciones del pedido de ejemplo.
export function Indicador({ paso,pagado,reserva,avance,margen }: {
  paso:number; pagado:boolean; reserva:number; avance:number; margen:number
}) {
  if (paso === 0) return <div className={a.presupuesto}>
    <Isotipo size={26}/><span>Presupuesto</span><b>PDF</b>
  </div>;
  if (paso === 1) return <div className={a.cobro}>
    <span>{pagado?100:30}% cobrado</span><span>{pagado?0:70}% pendiente</span>
    <div><i style={{width:pagado?"100%":"30%"}}/></div>
  </div>;
  if (paso === 2) return <div className={a.bobinas}>
    <div aria-hidden>{[0,1,2,3].map(i => <Bobina key={i}/>)}</div>
    <span>{formatPct(reserva)} del stock</span>
  </div>;
  if (paso === 3) return <Impresion avance={avance}/>;
  return <div className={a.beneficio}>
    <div aria-hidden>{Array.from({ length: 30 }, (_, i) => <i key={i} style={{ animationDelay: i * 18 + "ms",
      background:i<Math.round(30*margen)?"var(--brand)":"var(--borde)" }}/>)}</div>
    <span>{formatPct(margen)} de margen</span>
  </div>;
}
