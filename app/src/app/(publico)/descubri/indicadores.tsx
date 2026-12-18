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

// Representaciones del pedido de ejemplo. Cada paso mantiene la misma altura.
export function Indicador({ paso }: { paso: number }) {
  if (paso === 0) return <div className={a.presupuesto}>
    <Isotipo size={26}/><span>Presupuesto</span><b>PDF</b>
  </div>;
  if (paso === 1) return <div className={a.cobro}>
    <span>30% cobrado</span><span>70% pendiente</span>
    <div><i/></div>
  </div>;
  if (paso === 2) return <div className={a.bobinas}>
    <div aria-hidden>{[0,1,2,3].map(i => <Bobina key={i}/>)}</div>
    <span>80% reservado</span>
  </div>;
  if (paso === 3) return <div className={a.cobro}>
    <span>Placa 13</span><span>65% impresa</span>
    <div><i style={{width:"65%"}}/></div>
  </div>;
  return <div className={a.beneficio}>
    <div aria-hidden>{Array.from({ length: 30 }, (_, i) => <i key={i} style={{ animationDelay: i * 18 + "ms" }}/>)}</div>
    <span>{formatPct(112000 / 225000)} de margen</span>
  </div>;
}
