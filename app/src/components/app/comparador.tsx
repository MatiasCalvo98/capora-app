"use client";

import { useState } from "react";
import { Campo } from "@/components/ui/campo";
import { Panel } from "@/components/ui/panel";
import { esDirecto, netoCanal, precioParaNeto, tasa } from "@/lib/costos";
import { VENTA_DIRECTA } from "@/lib/presupuesto";
import { formatImporte, formatPct } from "@/lib/format";
import { leerNumero, numParaCampo } from "@/lib/numeros";
import type { CanalVenta } from "@/lib/datos/tipos";

export function Comparador({ costo, canales, precio }:{ costo:number; canales:CanalVenta[]; precio:number }) {
  const [objetivo,setObjetivo] = useState("");
  const [venta,setVenta] = useState<string|null>(null);
  const inverso = objetivo.trim() !== "";
  const base = venta ?? numParaCampo(Math.round(precio*100)/100);
  const valor = leerNumero(inverso ? objetivo : base);
  return <Panel titulo="Comparar canales" descripcion="Simulá una venta por unidad sin cambiar tus precios.">
    <div className="grid gap-3 sm:grid-cols-2">
      <Campo etiqueta="Precio de venta" name="simular" numerico prefijo="$" disabled={inverso}
        value={base} onChange={e=>setVenta(e.target.value)} />
      <Campo etiqueta="Quiero ganar" name="objetivo" numerico prefijo="$" placeholder="10.000"
        value={objetivo} onChange={e=>setObjetivo(e.target.value)} />
    </div>
    <p className="my-3 text-xs text-ink-muted">{inverso ? "Precio mínimo para alcanzar tu ganancia. Borrá el objetivo para volver a comparar a igual precio." : "Ingresá una ganancia para calcular cuánto cobrar en cada canal."}</p>
    <div aria-live="polite">
      {valor == null || valor < 0 || valor > 1e10 ? <p className="text-sm text-norinde-fg">Revisá el importe.</p> :
        [VENTA_DIRECTA,...canales.filter(c=>!esDirecto(c))].map((c,i)=>{
          if(tasa(c)>=1) return <p key={i}>Revisá los porcentajes de {c.nombre}.</p>;
          const p = inverso ? precioParaNeto(costo+valor,c) : valor;
          const {neto} = netoCanal(p,c);
          const ganancia = neto-costo;
          return <div key={i} className="border-t border-line py-3 text-sm">
            <div className="flex flex-wrap justify-between gap-1 font-semibold"><span className="break-words">{c.nombre}</span>
              <span className="tabular">{formatImporte(p)}</span></div>
            <div className="tabular mt-1 flex flex-wrap justify-between gap-1 text-[13px]">
              <span className="text-ink-muted">Cargos {formatImporte(p-neto)}</span>
              <b className={ganancia<0?"text-norinde-fg":"text-rinde-fg"}>Ganás {formatImporte(ganancia)} · {p?formatPct(ganancia/p):"—"}</b>
            </div>
          </div>;
        })}
    </div>
  </Panel>;
}
