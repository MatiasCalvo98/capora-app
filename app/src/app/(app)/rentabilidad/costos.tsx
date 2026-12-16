"use client";

import { useState } from "react";
import { Panel } from "@/components/ui/panel";
import { formatImporte, formatPct } from "@/lib/format";

const colores = [
  "var(--brand)",
  "color-mix(in srgb, var(--brand) 65%, var(--surface))",
  "color-mix(in srgb, var(--brand) 36%, var(--surface))",
  "color-mix(in srgb, var(--brand) 28%, var(--ink-muted))",
];

type Costo = { nombre: string; monto: number };

export function Costos({ costos, incompleto }: { costos: Costo[]; incompleto: boolean }) {
  const [activo, elegir] = useState<number | null>(null);
  const [fijo, fijar] = useState<number | null>(null);
  const elegido = activo ?? fijo;
  const actual = elegido == null ? null : costos[elegido];
  const total = costos.reduce((s,c) => s+c.monto, 0);
  const segmentos = costos.map((c,i) => {
    const desde = costos.slice(0,i).reduce((s,x)=>s+x.monto,0);
    const largo = total ? 100*c.monto/total : 0;
    const espacio = largo === 100 ? 0 : Math.min(largo/4,0.65);
    return { ...c, color: colores[i], largo, arco: largo-espacio, inicio: total ? 100*desde/total + espacio/2 : 0 };
  });
  const valor = formatImporte(actual?.monto ?? total);
  return <Panel titulo="Distribución de costos" className="@container flex flex-col"
    descripcion={incompleto ? "Faltan datos. Se muestran los costos conocidos." : undefined}>
    <div className="flex flex-1 flex-col items-center justify-center gap-5 @min-[430px]:flex-row @min-[430px]:gap-6">
      <div className="relative aspect-square w-[min(80%,218px)] shrink-0 @min-[430px]:w-[43%]">
        <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden="true">
          {!total && <circle cx="100" cy="100" r="88" fill="none" stroke="var(--surface-sunken)" strokeWidth="18" />}
          {segmentos.map((s,i) => s.largo > 0 && <circle key={s.nombre} cx="100" cy="100" r="88"
            className="cursor-pointer transition-[stroke-width,opacity] motion-reduce:transition-none" fill="none"
            stroke={s.color} strokeWidth={elegido===i ? 22 : 18} opacity={elegido==null || elegido===i ? 1 : 0.4}
            pathLength="100" strokeDasharray={s.arco+" 100"} strokeDashoffset={-s.inicio}
            onMouseEnter={()=>elegir(i)} onMouseLeave={()=>elegir(null)} onClick={()=>{ fijar(fijo===i ? null : i); elegir(null); }} />)}
        </svg>
        <div aria-live="polite" className="pointer-events-none absolute inset-[14%] flex flex-col items-center justify-center gap-1 text-center">
          <span className="text-xs text-ink-muted">{actual?.nombre ?? (incompleto?"Total conocido":"Total")}</span>
          <b className="tabular font-medium tracking-tight [overflow-wrap:anywhere]" style={{fontSize:"clamp(12px, "+(50/valor.length)+"cqw, 18px)"}}>{valor}</b>
          {actual && total>0 && <span className="tabular text-xs text-brand-text">{formatPct(actual.monto/total)}</span>}
        </div>
      </div>
      <div className="w-full min-w-0 divide-y divide-line @min-[430px]:flex-1">
        {segmentos.map((s,i)=><button type="button" key={s.nombre} aria-pressed={fijo===i}
          className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-x-2 gap-y-1 py-3 text-left text-[13px] hover:text-brand-text aria-pressed:text-brand-text"
          onFocus={()=>elegir(i)} onBlur={()=>elegir(null)} onMouseEnter={()=>elegir(i)} onMouseLeave={()=>elegir(null)}
          onClick={()=>{ fijar(fijo===i ? null : i); elegir(null); }}>
          <span className="flex items-center gap-2"><i className="size-2.5 rounded-full" style={{background:s.color}}/>{s.nombre}</span>
          <span className="tabular text-xs text-ink-muted @min-[292px]:@max-[430px]:ml-auto @min-[292px]:@max-[430px]:mr-2">{total ? formatPct(s.largo/100) : "—"}</span>
          <span className="tabular basis-full pl-[18px] text-sm font-medium [overflow-wrap:anywhere] @min-[292px]:@max-[430px]:basis-auto @min-[292px]:@max-[430px]:pl-0">{formatImporte(s.monto)}</span>
        </button>)}
      </div>
    </div>
  </Panel>;
}
