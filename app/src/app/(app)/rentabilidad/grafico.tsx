"use client";

import { useState } from "react";
import { formatFecha, formatImporte } from "@/lib/format";
import type { evolucion } from "@/lib/rentabilidad";

export function Grafico({serie,fallas=false}:{serie:ReturnType<typeof evolucion>;fallas?:boolean}){
  const [activo,elegir]=useState<number|null>(null);
  const datos=serie.map(b=>({
    fecha:formatFecha(b.desde).slice(0,5)+(b.hasta===b.desde?"":" – "+formatFecha(b.hasta).slice(0,5)),
    valores:fallas?[b.fallas]:[b.ventas,b.incompleto?null:b.ganancia],
    texto:fallas?b.fallas+" fallas · "+(b.sinCosto?"Costo incompleto":formatImporte(b.perdida)):
      "Ventas "+formatImporte(b.ventas)+" · Ganancia "+(b.incompleto?"pendiente":formatImporte(b.ganancia))
  }));
  const todos=datos.flatMap(d=>d.valores.map(n=>n??0));
  const minimo=Math.min(0,...todos), escala=Math.max(1,...todos)-minimo;
  const cero=-100*minimo/escala;
  const elegido=activo??datos.findLastIndex(d=>d.valores.some(Boolean));
  const actual=datos[elegido]??datos.at(-1)!;
  return <>
    {!fallas && <div className="mb-4 flex flex-wrap gap-4 text-xs">
      <span><i className="mr-1 inline-block size-2.5 rounded-full bg-ink-muted" /> Ventas</span>
      <span><i className="mr-1 inline-block size-2.5 rounded-full bg-brand" /> Ganancia</span>
      <span><i className="mr-1 inline-block size-2.5 rounded-full bg-norinde-fg" /> Pérdida</span>
    </div>}
    <div className="relative flex h-36 gap-0.5 border-y border-line">
      <div className="absolute inset-x-0 border-b border-line-strong" style={{bottom:cero+"%"}} />
      {datos.map((d,i)=><button type="button" key={i} aria-label={d.fecha+" · "+d.texto} aria-pressed={i===elegido}
        className="relative flex min-w-0 flex-1 cursor-pointer justify-center gap-0.5 rounded-md hover:bg-surface-sunken aria-pressed:bg-surface-sunken"
        onClick={()=>elegir(i)} onFocus={()=>elegir(i)}>
        {d.valores.map((n,j)=><span key={j} className="relative h-full w-[36%] max-w-9">
          {n!=null && n!==0 && <span className={"absolute inset-x-0 min-h-px rounded-sm "+(fallas?"bg-justo-fg":n<0?"bg-norinde-fg":j?"bg-brand":"bg-ink-muted")}
            style={{height:Math.abs(n)*100/escala+"%",bottom:(n<0?cero+n*100/escala:cero)+"%"}}/>}
        </span>)}
      </button>)}
    </div>
    <div className="mt-1 flex justify-between text-xs text-ink-muted"><span>{formatFecha(serie[0].desde)}</span><span>{formatFecha(serie.at(-1)!.hasta)}</span></div>
    <p className="tabular mt-4 text-[13px]" aria-live="polite"><b>{actual.fecha}</b> · {actual.texto}</p>
  </>;
}
