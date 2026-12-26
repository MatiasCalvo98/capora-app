"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { pedidoDemo } from "./pedido";
import v from "./taller.module.css";
import { Indicador, Margen } from "./indicadores";
import a from "./movimiento.module.css";
import Link from "next/link";
import { ArrowRight, Pause, Play, Printer, Boxes, Calculator, ChartNoAxesCombined, ClipboardList, FileText, PackageCheck, Percent, RotateCcw, Store } from "lucide-react";
import { formatARS, formatDuracion, formatImporte } from "@/lib/format";
import { PrecioVenta, usePlaca, usePrecio, useReducirMovimiento } from "./portada";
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
  { id:"presupuestos", icono:FileText, nombre:"Presupuestos", pregunta:"¿Me hacés precio por cantidad?",
    texto:"Partí de una receta del catálogo o importá un 3MF laminado. Ajustá el descuento, pedí una seña y compartí el PDF o el texto por WhatsApp." },
  { id:"pedidos", icono:ClipboardList, nombre:"Pedidos", pregunta:"¿Pagó todo o solo la seña?",
    texto:"Convertí el presupuesto aceptado en pedido. Registrá los pagos que verificaste y consultá el saldo y el historial de cada cliente, incluso después de entregar." },
  { id:"inventario", icono:Boxes, nombre:"Inventario", pregunta:"¿Me alcanza el lila para otro pedido?",
    texto:"Con Pro, al confirmar el pedido se reserva el material. Revisá faltantes, movimientos y mínimos. Al cambiar el precio de la bobina, podés revisar el costo de tu catálogo." },
  { id:"connect", icono:Printer, nombre:"Connect", pregunta:"¿Cómo viene la impresión?",
    texto:"Mirá avances y alertas, vinculá placas o dejalas como impresiones independientes. Con Pro, organizá las tandas en la cola y el calendario." },
  { id:"rentabilidad", icono:ChartNoAxesCombined, nombre:"Rentabilidad", pregunta:"¿Me conviene repetir este pedido?",
    texto:"Compará la estimación con el resultado al entregar. Registrá consumos, fallas y gastos. Con Pro, descubrí qué productos y canales te rinden más por hora." },
];

export function Recorrido() {
  const [indice, elegir] = useState(0);
  const paso = pasos[indice];
  const escena = useRef<HTMLDivElement>(null);
  const visible = useInView(escena, { amount: 0.5 });
  const reducir = useReducirMovimiento();
  const [automatico, reproducir] = useState<boolean | null>(null);
  const enCurso = automatico ?? !reducir;
  const [precio] = usePrecio();
  const [cantidad, cambiar] = useState(20);
  const [descuento, descontar] = useState(true);
  const [pagado, cobrar] = useState(false);
  const [stock, reponer] = useState(4000);
  const [avance, avanzar] = usePlaca();
  const [falla, repetir] = useState(true);

  useEffect(()=>{
    function navegar(){
      const i=pasos.findIndex(p=>"#"+p.id===location.hash);
      if(i>=0){elegir(i); reproducir(false);}
    }
    navegar();
    window.addEventListener("hashchange",navegar);
    return ()=>window.removeEventListener("hashchange",navegar);
  },[]);

  const p=pedidoDemo(precio,cantidad,descuento,pagado,falla);
  const gramos=(n:number)=>n.toLocaleString("es-AR")+" g";
  const libre=stock-p.consumo;
  const minutos=Math.round(240*(1-avance/100));
  const datos=[
    {dato:"Total del presupuesto",monto:formatARS(p.total),
      filas:[[cantidad+" × "+formatARS(precio),formatARS(p.lista)],["Descuento",formatARS(p.total-p.lista)],["Seña solicitada · 30%",formatARS(p.sena)]],
      accion:descuento?"Quitar descuento del 10%":"Aplicar 10% de descuento", tocar:()=>descontar(!descuento)},
    {dato:"Saldo por cobrar",monto:formatARS(p.saldo),
      filas:[["Total acordado",formatARS(p.total)],["Seña recibida",formatARS(p.sena)],["Saldo recibido",formatARS(pagado?p.total-p.sena:0)]],
      accion:pagado?"Deshacer cobro de ejemplo":"Simular cobro del saldo",tocar:()=>cobrar(!pagado)},
    {dato:libre<0?"Falta PLA lila":"PLA lila libre",monto:gramos(Math.abs(libre)),
      filas:[["En el estante",gramos(stock)],["Necesitás reservar",gramos(p.consumo)],["Consumo por florero","160 g"]],
      accion:stock===4000?"Probar con 1 kg menos":"Reponer 1 kg",tocar:()=>reponer(stock===4000?3000:4000)},
    {dato:"Bambu Lab A1 · Placa actual",monto:avance===100?"Terminada":avance+"% impresa",
      filas:[["Tiempo restante",formatDuracion(minutos)],["Bambu Lab A1 mini","Disponible"],["Duración por placa","4 h"]],
      accion:avance===100?"Reiniciar simulación":"Avanzar la impresión de ejemplo",tocar:()=>avanzar(avance===100?0:Math.min(avance+20,100))},
    {dato:p.ganancia<0?"Pérdida del pedido":"Ganancia del pedido",monto:formatARS(p.ganancia),
      filas:[["Venta directa",formatARS(p.total)],["Producción y caja",formatARS(-p.produccion)],["Reimpresión",formatARS(-p.reimpresion)]],
      accion:falla?"Ver sin reimpresión":"Simular una reimpresión",tocar:()=>repetir(!falla)},
  ][indice];

  return <section className={s.recorrido} id="taller">
    <p className={s.etiqueta}><PackageCheck size={18}/> Un pedido de ejemplo · Florero Espiral</p>
    <h2>Del presupuesto <em>al último cobro.</em></h2>
    <div className={v.lote}>
      {pasos.map(p=><span className={v.ancla} id={p.id} key={p.id}/>)}
      <label>Probá con
        <select value={cantidad} onChange={e=>{cambiar(Number(e.target.value)); reproducir(false);}}>
          {[10,20,30].map(n=><option key={n} value={n}>{n} floreros</option>)}
        </select>
      </label>
      <a href="#ejemplo">{formatARS(precio)} por pieza · Editar</a>
    </div>
    <div className={a.controles}>
      <div className={s.pasos}>{pasos.map(({ icono: Icono, nombre }, i) =>
        <button key={nombre} aria-pressed={indice === i} onClick={() => {
          elegir(i);
          reproducir(false);
          window.history.replaceState(null,"","#"+pasos[i].id);
        }}>
          <Icono size={18}/>{nombre}
          {indice === i && enCurso && <i key={indice} className={a.progreso} aria-hidden
            style={{ animationPlayState: visible ? "running" : "paused" }}
            onAnimationEnd={() => {
              if (enCurso && visible) elegir(v => (v + 1) % pasos.length);
            }}/>}
        </button>
      )}</div>
      <button className={a.reproduccion} aria-label={enCurso ? "Pausar recorrido" : "Reproducir recorrido"}
        onClick={() => reproducir(!enCurso)}>{enCurso ? <Pause size={16}/> : <Play size={16}/>}</button>
    </div>
    <div className={s.escena} ref={escena} aria-live={enCurso ? "off" : "polite"}
      onFocus={()=>reproducir(false)} onPointerDown={()=>reproducir(false)}>
      <div className={a.contenido} key={indice}>
        <div><h3>{paso.pregunta}</h3><p>{paso.texto}</p>
          {paso.id==="connect"&&<small className={v.requisito}>PC Windows en la misma red · Una A1 mini y una A1 o A1 Combo por PC. Las impresiones se inician desde el laminador o la máquina.</small>}
          <Link href="/ingresar?registro=1">Crear mi taller gratis <ArrowRight size={17}/></Link>
        </div>
        <div className={s.ficha}>
          <Indicador paso={indice} pagado={pagado} reserva={p.consumo/stock} avance={avance} margen={p.ganancia/p.total}/>
          <p>{datos.dato}</p><strong className={(indice===2&&libre<0)||(indice===4&&p.ganancia<0)?v.alerta:undefined}>{datos.monto}</strong>
          <dl>{datos.filas.map(([k,valor]) => <div key={k}><dt>{k}</dt><dd>{valor}</dd></div>)}</dl>
          <button className={v.accion} onClick={()=>{reproducir(false); datos.tocar();}}>{datos.accion}<ArrowRight size={16}/></button>
        </div>
      </div>
    </div>
  </section>;
}
