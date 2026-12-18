"use client";
import { useState } from "react";
import { Campo } from "@/components/ui/campo";
import { formatARS } from "@/lib/format";
import { leerNumero } from "@/lib/numeros";
import { objetivoMensual } from "@/lib/suscripcion";

type Venta = { nombre: string; ganancia: number; comision: number; unidades: number; minutos: number };

export function Meta({ venta }: { venta: Venta | null }) {
  const [meta,fijar]=useState("1.500.000");
  const [horas,capacidad]=useState("360");
  const [canal,elegir]=useState(false);
  const margen=venta ? (canal ? venta.comision : venta.ganancia) : 0;
  const resultado=venta && objetivoMensual(leerNumero(meta)??0,margen,venta.unidades,venta.minutos,leerNumero(horas)??0);
  return <section id="meta" className="glass grid scroll-mt-8 gap-6 rounded-[26px] p-6 sm:p-8 lg:grid-cols-2">
    <div>
      <p className="text-xs font-semibold tracking-widest text-brand-text uppercase">Tu objetivo mensual · Gratis</p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight">¿Cuántas piezas tendrías que vender?</h2>
      <p className="mt-2 text-sm leading-6 text-ink-muted">Usamos la ganancia por pieza de tu cotización. Sumá a la meta los gastos fijos que quieras cubrir y cargá las horas que tus máquinas pueden imprimir.</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Campo name="meta" etiqueta="Meta en pesos" numerico prefijo="$" maxLength={14} value={meta} onChange={e=>fijar(e.target.value)}/>
        <Campo name="capacidad" etiqueta="Horas disponibles" numerico sufijo="h" maxLength={6} value={horas} onChange={e=>capacidad(e.target.value)}/>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={canal} onChange={e=>elegir(e.target.checked)}/>Incluir la comisión de la venta</label>
    </div>
    <div aria-live="polite" className="solid flex min-w-0 flex-col justify-center gap-3 rounded-xl p-6 text-sm break-words">
      <a href="#datos" className="mb-1 w-fit text-sm font-semibold text-brand-text">↑ Cambiar pieza y costos</a>
      {!venta ? <p>Completá la cotización de arriba para calcular tu objetivo. Tu meta se mantiene mientras editás.</p> : resultado?<><p className="[overflow-wrap:anywhere]">{venta.nombre} · {formatARS(margen)} de ganancia por pieza</p><p className="text-4xl font-semibold tracking-tight text-brand-text">{resultado.piezas.toLocaleString("es-AR")} piezas</p>
        <p>{resultado.placas.toLocaleString("es-AR")} placas completas · {resultado.horas.toLocaleString("es-AR")} h de máquina</p>
        <p className="rounded-lg bg-surface-sunken p-3">{resultado.faltan?"Te faltan "+resultado.faltan.toLocaleString("es-AR")+" h. Probá otro precio o una placa con más unidades.":"Con las horas que cargaste, tenés capacidad para producirlas."}</p>
      </>:<p>{margen<=0?"Con este precio no queda margen. Revisá los costos o subí el precio para proyectar tu meta.":"Completá el objetivo y las horas con valores mayores a cero."}</p>}
    </div>
  </section>;
}
