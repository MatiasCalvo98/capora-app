"use client";

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { Printer, Store, TrendingUp, TrendingDown } from "lucide-react";
import { motion, useSpring, useTransform } from "motion/react";
import { formatARS, formatPct } from "@/lib/format";
import { simularVenta, venta } from "@/lib/primera-cotizacion";
import s from "../publico.module.css";
import a from "./movimiento.module.css";
import v from "./taller.module.css";

const consulta = "(prefers-reduced-motion: reduce)";
function observar(avisar: () => void) {
  const media = matchMedia(consulta);
  media.addEventListener("change", avisar);
  return () => media.removeEventListener("change", avisar);
}

export function useReducirMovimiento() {
  return useSyncExternalStore(observar, () => matchMedia(consulta).matches, () => true);
}

const Precio = createContext<[number, (precio: number) => void] | null>(null);
const Placa = createContext<[number, (avance:number)=>void] | null>(null);
export function VentaInteractiva({ children }: { children: ReactNode }) {
  const valor = useState(venta);
  const placa = useState(65);
  return <Precio.Provider value={valor}><Placa.Provider value={placa}>{children}</Placa.Provider></Precio.Provider>;
}

export function usePlaca(){
  const datos = useContext(Placa);
  if (!datos) throw new Error("Falta la placa de la demostración.");
  return datos;
}

export function usePrecio() {
  const datos = useContext(Precio);
  if (!datos) throw new Error("Falta el precio de la demostración.");
  return datos;
}

const minimo = 5500;
const maximo = 19500;

export function PrecioVenta({ ganancia }: { ganancia?: number }) {
  const [precio, cambiar] = usePrecio();
  const porcentaje = 100 * (precio - minimo) / (maximo - minimo);
  return <label className={a.precio}>
    <span>{ganancia == null ? "Precio de lista" : "Precio de venta"} <b>{formatARS(precio)}</b></span>
    <input type="range" min={minimo} max={maximo} step="100" value={precio}
      aria-label={ganancia == null ? "Precio de lista del simulador" : "Precio de venta del florero"}
      aria-valuetext={formatARS(precio) + (ganancia == null ? "" : ", ganancia " + formatARS(ganancia))}
      style={{ backgroundSize: porcentaje + "% 4px, 100% 4px" }}
      onChange={ev => cambiar(ev.currentTarget.valueAsNumber)}/>
  </label>;
}

// Las curvas continúan por detrás de la pieza, como capas de filamento.
function Filamento() {
  return <svg className={a.hilos} aria-hidden viewBox="0 0 1440 690" preserveAspectRatio="none" fill="none">
    <defs>
      <linearGradient id="hilo">
        <stop stopColor="var(--brand)" stopOpacity=".9"/>
        <stop offset=".29" stopColor="var(--brand)" stopOpacity=".25"/>
        <stop offset=".48" stopColor="var(--brand)" stopOpacity=".8"/>
        <stop offset=".7" stopColor="var(--brand)" stopOpacity="0"/>
        <stop offset="1" stopColor="var(--brand)"/>
      </linearGradient>
    </defs>
    <g stroke="url(#hilo)" strokeWidth=".9">
      {Array.from({ length: 22 }, (_, i) => <path key={i}
        d={`M-60 ${494 + i * 11} C245 ${805 - i * 9} 475 ${705 + i * 6} 760 ${532 - i * 8} S1180 ${560 + i * 7} 1500 ${240 - i * 10}`}
      />)}
    </g>
  </svg>;
}

function Orbita() {
  // El tramo posterior termina en los bordes del florero. La luz viaja por el frente.
  const vuelta = "M350 476 C80 540 44 645 230 650 C440 657 850 530 877 425 C894 361 765 368 605 404";
  return <svg aria-hidden viewBox="0 0 1000 1000" className={a.orbita} fill="none">
    <defs>
      <linearGradient id="reflejo" x1="0" y1="0" x2="0.8" y2="1">
        <stop stopColor="var(--brand)" stopOpacity=".05"/>
        <stop offset=".5" stopColor="var(--brand-text)" stopOpacity=".7"/>
        <stop offset="1" stopColor="var(--brand)" stopOpacity=".12"/>
      </linearGradient>
    </defs>
    <path d={vuelta} stroke="url(#reflejo)" strokeWidth="1.5"/>
    <path d={vuelta} stroke="var(--brand-text)" strokeOpacity=".22" transform="translate(0 9)"/>
    <path d={vuelta} className={a.luz} pathLength="100" stroke="var(--ink)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="2 110"/>
  </svg>;
}

export function Portada({ imagen, children }: { imagen: ReactNode; children: ReactNode }) {
  const [precio] = usePrecio();
  const [avance] = usePlaca();
  const { ganancia } = simularVenta(false, false, false, precio);
  const Icono = ganancia < 0 ? TrendingDown : TrendingUp;
  const reducir = useReducirMovimiento();
  const resorte = { stiffness: 110, damping: 21 };
  const x = useSpring(0, resorte);
  const y = useSpring(0, resorte);
  const cercaX = useTransform(x, n => n * -1.5);
  const cercaY = useTransform(y, n => n * -1.5);
  const alejar = () => { x.set(0); y.set(0); };
  return <section className={s.portada}
    onPointerMove={ev => {
      if (reducir || ev.pointerType !== "mouse" || ev.buttons || ev.target instanceof HTMLInputElement) return;
      const caja = ev.currentTarget.getBoundingClientRect();
      x.set(((ev.clientX - caja.left) / caja.width - .5) * 20);
      y.set(((ev.clientY - caja.top) / caja.height - .5) * 25);
    }} onPointerLeave={alejar}>
    <Filamento/>
    <div className={s.ancho}>
      {children}
      <figure className={s.foto} aria-label="Ejemplo de venta directa de un florero">
        <motion.div className={a.halo} style={{ x: cercaX, y: cercaY }}/>
        {imagen}
        <Orbita/>
        <motion.a className={s.archivo} style={{ x, y }} href="#tienda">
          <Store size={24} strokeWidth={1.55}/>
          <div><b>Mi tienda</b><span>3 piezas publicadas</span></div>
        </motion.a>
        <motion.a href="#connect" className={v.maquina} style={{ x:cercaX, y:cercaY }}>
          <Printer size={21}/><div>Bambu Lab A1<small>{avance===100?"Terminada":"Imprimiendo"} · {avance}%</small><i style={{backgroundSize:avance+"% 100%"}}/></div>
        </motion.a>
        <figcaption className={s.ganancia} data-perdida={ganancia < 0}>
          <span><Icono size={17}/> Ganancia por pieza</span>
          <div>{formatARS(ganancia)} <small>{formatPct(ganancia / precio)}</small></div>
          <PrecioVenta ganancia={ganancia}/>
        </figcaption>
      </figure>
    </div>
  </section>;
}
