"use client";
import { useState } from "react";
import { ArrowRight, ChartNoAxesCombined } from "lucide-react";
import Link from "next/link";
import { formatARS } from "@/lib/format";
import { simularMargen, PRECIO_REGULAR } from "@/lib/suscripcion";
import s from "../publico.module.css";

export function Margen({disponible,beta}:{disponible:boolean;beta:boolean}){
  const [cantidad,cambiar]=useState(25);
  const [adicional,ajustar]=useState(1500);
  const [promo,oferta]=useState(true);
  const fundador=disponible&&promo;
  const {mes,anio}=simularMargen(cantidad,adicional,fundador,beta);
  return <section className={s.margen} id="margen">
    <div>
      <p className={s.etiqueta}><ChartNoAxesCombined size={18}/>Simulá tu mes</p>
      <h2>¿Cuánto cambia tu mes si <em>ajustás el precio?</em></h2>
      <p>Si hoy dejás afuera parte de la luz, la comisión o tu tiempo, probá qué pasaría si pudieras recuperar ese margen sin perder pedidos.</p>
      <Link href="/cotizar" className="mt-6 text-sm font-semibold text-brand-text">Revisar una venta mía <ArrowRight size={17}/></Link>
    </div>
    <div className={s.simulador}>
      <label>Pedidos por mes <b>{cantidad}</b>
        <input type="range" min="1" max="150" value={cantidad} onChange={e=>cambiar(+e.target.value)}/></label>
      <label>Margen extra por pedido <b>{formatARS(adicional)}</b>
        <input type="range" min="0" max="6000" step="100" value={adicional} onChange={e=>ajustar(+e.target.value)}/></label>
      {disponible&&<label className={s.fundador}><input type="checkbox" checked={fundador} onChange={e=>oferta(e.target.checked)}/> Usar precio de Pro Founder</label>}
      <div aria-live="polite">
        <span>{beta?"Margen adicional por mes":"Diferencia mensual después de pagar Pro"}</span>
        <strong className={mes<0?"text-norinde-fg":"text-brand-text"}>{formatARS(mes)}</strong>
        <p>{formatARS(anio)} en 12 meses {beta?"si mantenés ese margen por pedido":fundador?`si renovás a ${formatARS(PRECIO_REGULAR)} después del sexto mes`:`a ${formatARS(PRECIO_REGULAR)} por mes`}.</p>
      </div>
      <small>Simulación con ventas constantes. El resultado depende de tus costos y de que el cliente acepte el nuevo precio.</small>
    </div>
  </section>;
}
