"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, MessageCircle, Minus, Plus, Store } from "lucide-react";
import { formatARS } from "@/lib/format";
import { usePrecio } from "./portada";
import s from "../publico.module.css";
import v from "./taller.module.css";

const piezas = [
  { nombre:"Florero Espiral", color:"Lila", detalle:"18 cm · PLA", precio:null },
  { nombre:"Maceta Sol", color:"Terracota", detalle:"12 cm · PLA", precio:8900 },
  { nombre:"Lámpara Nube", color:"Salvia", detalle:"22 cm · PLA", precio:24500 },
];

export function Vidriera(){
  const [precio] = usePrecio();
  const [indice, elegir] = useState(0);
  const [cantidad, cambiar] = useState(1);
  const [consulta, mostrar] = useState(false);
  const pieza = piezas[indice];
  return <section id="tienda" className={v.tienda}>
    <div>
      <p className={s.etiqueta}><Store size={18}/> Tu tienda online</p>
      <h2>En lugar de veinte fotos,<br/><em>mandá un solo link.</em></h2>
      <p className={v.texto}>Subí fotos, elegí colores y poné precios. Tus clientes ven lo que hacés y te consultan por WhatsApp. Tus costos quedan en el taller.</p>
      <ul className={v.lista}>
        <li><Check/>Hasta 5 productos gratis en Maker</li>
        <li><Check/>Un enlace y un QR para compartir</li>
        <li><Check/>Carrito, promociones y pedidos desde consultas con Pro</li>
      </ul>
      <Link className={s.boton} href="/ingresar?registro=1">Crear mi tienda gratis <ArrowRight size={17}/></Link>
    </div>
    <div className={v.escaparate}>
      <div className={v.dominio}><i/><i/><i/><span>capora3d.com/t/forma</span></div>
      <div className={v.interior}>
        <div className={v.titulo}><b>Forma 3D</b><span>Tienda de ejemplo</span></div>
        <p>Elegí una pieza y probá una consulta.</p>
        <div className={v.piezas}>
          {piezas.map((p,i)=><button key={p.nombre} aria-pressed={i===indice}
            onClick={()=>{elegir(i); cambiar(1); mostrar(false);}}>
            <span><Image src="/taller-muestra.png" width={2172} height={724}
              sizes="(max-width: 760px) 90vw, 52vw" alt="" style={{transform:"translateX(-"+i*100/3+"%)"}}/></span>
            <b>{p.nombre}</b>{formatARS(p.precio??precio)}
          </button>)}
        </div>
        <div className={v.seleccion} key={indice}>
          <div><b>{pieza.nombre}</b><small>{pieza.color} · {pieza.detalle}</small></div>
          <div className={v.cantidad}>
            <button disabled={cantidad===1} aria-label="Quitar una pieza" onClick={()=>cambiar(cantidad-1)}><Minus size={16}/></button>
            <b>{cantidad}</b>
            <button disabled={cantidad===99} aria-label="Sumar una pieza" onClick={()=>cambiar(cantidad+1)}><Plus size={16}/></button>
          </div>
        </div>
        <button className={v.whatsapp} aria-expanded={consulta} onClick={()=>mostrar(!consulta)}>
          <MessageCircle size={19}/>{consulta?"Ocultar consulta":"Simular consulta"} · {formatARS(cantidad*(pieza.precio??precio))}
        </button>
        {consulta&&<div className={v.mensaje} aria-live="polite">
          ¡Hola! Me interesa {pieza.nombre} en color {pieza.color.toLowerCase()}. ¿Tenés disponibilidad para {cantidad} {cantidad===1?"unidad":"unidades"}?
          <small>Vista previa · No se envía ningún mensaje.</small>
        </div>}
      </div>
    </div>
  </section>;
}
