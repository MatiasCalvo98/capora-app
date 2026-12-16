"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Boxes, Calculator, ChartNoAxesCombined, ClipboardList, FileText, PackageCheck, Percent, RotateCcw, Store } from "lucide-react";
import { formatARS, formatImporte } from "@/lib/format";
import { simularVenta, venta } from "@/lib/primera-cotizacion";
import s from "../publico.module.css";

const situaciones = [
  { icono: Store, titulo: "Vendés con comisión", detalle: "15% sobre la venta" },
  { icono: Percent, titulo: "Te piden una rebaja", detalle: "10% de descuento" },
  { icono: RotateCcw, titulo: "Falló la impresión", detalle: "Otra placa completa" },
];

export function Ejemplo() {
  const [activo, cambiar] = useState([false, false, false]);
  const r = simularVenta(activo[0], activo[1], activo[2]);
  const base = simularVenta(false, false, false);
  const partes = [
    ["Material, máquina, trabajo y caja", r.costo],
    [activo[2] ? "Reimpresión" : "Reserva por fallas", r.cobertura],
    ["Descuento", venta - r.cobrado],
    ["Comisión", r.cargos],
  ] as const;
  return <section id="ejemplo" className={s.ejemplo}>
    <div>
      <p className={s.etiqueta}><Calculator size={17}/> Probá con el florero</p>
      <h2>“¿Me hacés precio?”</h2>
      <p>Antes de decir que sí, fijate cuánto te queda. Combiná estas situaciones y mirá cómo cambia tu ganancia.</p>
      <div className={s.interruptores}>{situaciones.map(({ icono: Icono, titulo, detalle }, i) =>
        <button key={titulo} aria-pressed={activo[i]} onClick={() => cambiar(activo.map((v, j) => i === j ? !v : v))}>
          <Icono size={20}/><span>{titulo}<small>{detalle}</small></span><i/>
        </button>
      )}</div>
    </div>
    <div className={s.cuenta}>
      <div><span>Florero Espiral</span><span>1 unidad · PLA</span></div>
      <div aria-live="polite" aria-atomic="true" className={s.importe}>
        {r.ganancia < 0 ? "Perdés por pieza" : "Te queda por pieza"}
        <strong className={r.ganancia < 0 ? "text-norinde-fg" : "text-brand-text"}>{formatImporte(Math.abs(r.ganancia))}</strong>
      </div>
      <div className={s.bandas} aria-hidden>{[...partes.map(p => p[1]), Math.max(0, r.ganancia)].map((v, i) =>
        <i key={i} style={{width: (100 * v / venta) + "%"}}/>)}</div>
      <dl>
        <div><dt>Precio de lista</dt><dd>{formatARS(venta)}</dd></div>
        {partes.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ? "−" : ""}{formatImporte(v)}</dd></div>)}
      </dl>
      <p className={s.lectura}>{r.listaObjetivo > venta
        ? <>Para que te queden los mismos <b>{formatARS(base.ganancia)}</b>, tu precio de lista tendría que ser <b>{formatARS(r.listaObjetivo)}</b>.</>
        : "Si solo contaras el filamento, dejarías afuera $2.500 de costo por pieza."}</p>
      <Link href="/cotizar">Probar con mi pieza <ArrowRight size={17}/></Link>
    </div>
  </section>;
}

const pasos = [
  { icono: FileText, nombre: "Presupuestos", pregunta: "¿Cuánto le paso por 20?",
    texto: "Simulá cantidades y descuentos según las placas que necesitás. Mandá un PDF con el precio y la seña, sin mostrar tus costos.",
    dato: "Total del presupuesto", monto: "$225.000", filas: [["20 floreros × $12.500", "$250.000"], ["Descuento del 10%", "−$25.000"], ["Seña solicitada · 30%", "$67.500"]] },
  { icono: ClipboardList, nombre: "Pedidos", pregunta: "¿Me pagó la seña o me dijo que la iba a pagar?",
    texto: "Convertí el presupuesto en pedido. Registrá cada cobro y consultá qué te falta entregar y cuánto te deben, sin revolver chats.",
    dato: "Saldo por cobrar", monto: "$157.500", filas: [["Pedido de 20 floreros", "En producción"], ["Total acordado", "$225.000"], ["Seña recibida", "$67.500"]] },
  { icono: Boxes, nombre: "Inventario", pregunta: "¿Me alcanza el lila para el viernes?",
    texto: "Cuando aceptás el pedido, Capora reserva el material. Ves cuánto queda libre para la próxima venta y qué necesitás reponer.",
    dato: "PLA lila disponible", monto: "800 g", filas: [["En el estante", "4.000 g"], ["Reservado · 20 floreros", "3.200 g"], ["Consumo por florero", "160 g"]] },
  { icono: ChartNoAxesCombined, nombre: "Rentabilidad", pregunta: "¿Me conviene volver a hacer este pedido?",
    texto: "Compará lo que esperabas ganar con el resultado al entregar. Incluí las fallas y los cargos reales para elegir qué imprimir la próxima vez.",
    dato: "Ganancia del pedido", monto: "$112.000", filas: [["Venta directa", "$225.000"], ["Producción y embalaje", "−$108.800"], ["Una reimpresión", "−$4.200"]] },
];

export function Recorrido() {
  const [indice, elegir] = useState(0);
  const paso = pasos[indice];
  return <section className={s.recorrido} id="taller">
    <p className={s.etiqueta}><PackageCheck size={18}/> Un pedido de 20 floreros</p>
    <h2>Del primer mensaje al último cobro.</h2>
    <div className={s.pasos}>{pasos.map(({ icono: Icono, nombre }, i) =>
      <button key={nombre} aria-pressed={indice === i} onClick={() => elegir(i)}><Icono size={18}/>{nombre}</button>
    )}</div>
    <div className={s.escena} key={indice} aria-live="polite">
      <div><h3>{paso.pregunta}</h3><p>{paso.texto}</p>
        <Link href="/ingresar?registro=1">Crear mi taller gratis <ArrowRight size={17}/></Link>
      </div>
      <div className={s.ficha}>
        <p>{paso.dato}</p><strong>{paso.monto}</strong>
        <dl>{paso.filas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </div>
    </div>
  </section>;
}
