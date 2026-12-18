"use client";

import { useRef, useState } from "react";
import { useInView } from "motion/react";
import { Indicador, Margen } from "./indicadores";
import a from "./movimiento.module.css";
import Link from "next/link";
import { ArrowRight, Pause, Play, Printer, Boxes, Calculator, ChartNoAxesCombined, ClipboardList, FileText, PackageCheck, Percent, RotateCcw, Store } from "lucide-react";
import { formatARS, formatImporte } from "@/lib/format";
import { PrecioVenta, usePrecio, useReducirMovimiento } from "./portada";
import { simularVenta, venta as inicial } from "@/lib/primera-cotizacion";
import s from "../publico.module.css";

const situaciones = [
  { icono: Store, titulo: "Vendés con comisión", detalle: "15% sobre la venta" },
  { icono: Percent, titulo: "Te piden una rebaja", detalle: "10% de descuento" },
  { icono: RotateCcw, titulo: "Falló la impresión", detalle: "Otra placa completa" },
];

export function Ejemplo() {
  const [venta, cambiarPrecio] = usePrecio();
  const [activo, cambiar] = useState([false, false, false]);
  const r = simularVenta(activo[0], activo[1], activo[2], venta);
  const base = simularVenta(false, false, false, venta);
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
      <p>Le bajás un 10% para cerrar la venta. La tienda te cobra comisión. Y a tres horas de terminar, falla la placa. Activá cada imprevisto y mirá cuánto te queda.</p>
      <PrecioVenta/>
      <div className={s.interruptores}>{situaciones.map(({ icono: Icono, titulo, detalle }, i) =>
        <button key={titulo} aria-pressed={activo[i]} onClick={() => cambiar(activo.map((v, j) => i === j ? !v : v))}>
          <Icono size={20}/><span>{titulo}<small>{detalle}</small></span><i/>
        </button>
      )}</div>
    </div>
    <div className={s.cuenta}>
      <div><span>Florero Espiral</span><span>1 unidad · PLA</span></div>
      <div className={s.importe}>
        <div aria-live="polite" aria-atomic="true">
          {r.ganancia < 0 ? "Perdés por pieza" : "Te queda por pieza"}
          <strong key={activo.join()} className={r.ganancia < 0 ? "text-norinde-fg" : "text-brand-text"}>{formatImporte(Math.abs(r.ganancia))}</strong>
        </div>
        <Margen valor={r.ganancia / venta}/>
      </div>
      <div className={s.bandas} aria-hidden>{[...partes.map(p => p[1]), Math.max(0, r.ganancia)].map((v, i) =>
        <i key={i} style={{width: (100 * v / venta) + "%"}}/>)}</div>
      <dl>
        <div><dt>Precio de lista</dt><dd>{formatARS(venta)}</dd></div>
        {partes.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ? "−" : ""}{formatImporte(v)}</dd></div>)}
      </dl>
      <p className={s.lectura}>{base.ganancia <= 0 ? "Con ese precio ya estás al límite en venta directa. Subí el precio para dejar margen." : r.listaObjetivo > venta
        ? <>Para que te queden los mismos <b>{formatARS(base.ganancia)}</b>, tu precio de lista tendría que ser <b>{formatARS(r.listaObjetivo)}</b>.</>
        : "Si solo contaras el filamento, dejarías afuera $2.500 de costo por pieza."}</p>
      <div className={a.pieCuenta}>
        <Link href="/cotizar">Probar con mi pieza <ArrowRight size={17}/></Link>
        <button disabled={venta === inicial && !activo.some(Boolean)} className="text-sm text-ink-muted disabled:invisible" onClick={() => { cambiarPrecio(inicial); cambiar([false, false, false]); }}>Reiniciar</button>
      </div>
    </div>
  </section>;
}

const pasos = [
  { icono: FileText, nombre: "Presupuestos", pregunta: "“Si te pido 20, ¿me mejorás el precio?”",
    texto: "Hacé la cuenta antes de responder por WhatsApp. Capora calcula cuántas placas necesitás y cuánto te deja el descuento. Enviá el precio y la seña en PDF.",
    dato: "Total del presupuesto", monto: "$225.000", filas: [["20 floreros × $12.500", "$250.000"], ["Descuento del 10%", "−$25.000"], ["Seña solicitada · 30%", "$67.500"]] },
  { icono: ClipboardList, nombre: "Pedidos", pregunta: "¿Me pagó la seña o me mandó un “ya te transfiero”?",
    texto: "Convertí el presupuesto en pedido. Registrá cada cobro y consultá qué te falta entregar y cuánto te deben, sin revolver chats.",
    dato: "Saldo por cobrar", monto: "$157.500", filas: [["Pedido de 20 floreros", "En producción"], ["Total acordado", "$225.000"], ["Seña recibida", "$67.500"]] },
  { icono: Boxes, nombre: "Inventario", pregunta: "¿Me alcanza el lila o ya lo prometí en otro pedido?",
    texto: "Cuando aceptás el pedido, Pro reserva el material. Ves cuánto queda libre para la próxima venta y qué necesitás reponer.",
    dato: "PLA lila disponible", monto: "800 g", filas: [["En el estante", "4.000 g"], ["Reservado · 20 floreros", "3.200 g"], ["Consumo por florero", "160 g"]] },
  { icono: Printer, nombre: "Connect", pregunta: "¿La máquina sigue imprimiendo o se frenó hace una hora?",
    texto: "Mirá el avance y los avisos de tu A1 mini o A1 desde Capora. Podés vincular la impresión al pedido después. Connect funciona con una PC Windows en el taller.",
    dato: "Avance de la placa actual", monto: "65%", filas: [["Bambu Lab A1", "Imprimiendo"], ["Floreros terminados", "12 de 20"], ["Tiempo restante de placa", "1 h 24 min"]] },
  { icono: ChartNoAxesCombined, nombre: "Rentabilidad", pregunta: "Vendí los 20. ¿Me conviene repetirlo al mismo precio?",
    texto: "Compará lo que esperabas ganar con el resultado al entregar. Incluí las fallas y los cargos reales para elegir qué imprimir la próxima vez.",
    dato: "Ganancia del pedido", monto: "$112.000", filas: [["Venta directa", "$225.000"], ["Producción y embalaje", "−$108.800"], ["Una reimpresión", "−$4.200"]] },
];

export function Recorrido() {
  const [indice, elegir] = useState(0);
  const paso = pasos[indice];
  const escena = useRef<HTMLDivElement>(null);
  const visible = useInView(escena, { amount: 0.55 });
  const reducir = useReducirMovimiento();
  const [automatico, reproducir] = useState<boolean | null>(null);
  const enCurso = automatico ?? !reducir;
  const seleccionar = (i: number) => {
    elegir(i);
    reproducir(false);
  };
  return <section className={s.recorrido} id="taller">
    <p className={s.etiqueta}><PackageCheck size={18}/> Un pedido de 20 floreros</p>
    <h2>El cliente ya dijo que sí. ¿Llegás al viernes?</h2>
    <div className={a.controles}>
      <div className={s.pasos}>{pasos.map(({ icono: Icono, nombre }, i) =>
        <button key={nombre} aria-pressed={indice === i} onClick={() => seleccionar(i)}>
          <Icono size={18}/>{nombre}
          {indice === i && <i key={indice} className={a.progreso} aria-hidden
            style={{ animationPlayState: visible && enCurso ? "running" : "paused" }}
            onAnimationEnd={() => {
              if (enCurso && visible) elegir(v => (v + 1) % pasos.length);
            }}/>}
        </button>
      )}</div>
      <button className={a.reproduccion} aria-label={enCurso ? "Pausar recorrido" : "Reproducir recorrido"}
        onClick={() => reproducir(!enCurso)}>{enCurso ? <Pause size={16}/> : <Play size={16}/>}</button>
    </div>
    <div className={s.escena} ref={escena} aria-live={enCurso ? "off" : "polite"}>
      <div className={a.contenido} key={indice}>
        <div><h3>{paso.pregunta}</h3><p>{paso.texto}</p>
          <Link href="/ingresar?registro=1">Crear mi taller gratis <ArrowRight size={17}/></Link>
        </div>
        <div className={s.ficha}>
          <Indicador paso={indice}/>
          <p>{paso.dato}</p><strong>{paso.monto}</strong>
          <dl>{paso.filas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </div>
    </div>
  </section>;
}
