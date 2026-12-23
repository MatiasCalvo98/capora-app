"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowRight, Calculator, FileText, Layers3, PackageCheck, Settings2, Spool, X, BookOpen } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

const pasos=[
  {ruta:"/",icono:Layers3,titulo:"¿Cuánto te dejó tu última pieza?",texto:"Elegí algo que ya vendiste. Vamos a seguirlo desde el costo de la placa hasta el cobro. Podés salir de la guía y volver desde Inicio.",ir:"Configurar costos"},
  {ruta:"/ajustes",icono:Settings2,titulo:"Dale un valor a tu tiempo",texto:"Cargá tu hora de trabajo, la luz y una impresora con su consumo y desgaste. Si vendés con comisión, agregá el canal. Guardá tus cambios antes de avanzar.",ir:"Ver insumos"},
  {ruta:"/insumos",icono:Spool,titulo:"Empezá con una bobina",texto:"Agregá el filamento, los gramos que trae y lo que pagaste. Capora usa ese valor para estimar cuánto cuesta reponer cada gramo.",ir:"Ir a la calculadora"},
  {ruta:"/calculadora",icono:Calculator,titulo:"Cotizá la placa completa",texto:"Importá el 3MF laminado o ingresá tiempo y gramos a mano. Indicá cuántas piezas vendibles salen de la placa y compará tu precio con el costo. Guardá la receta.",ir:"Ver presupuestos"},
  {ruta:"/presupuestos",icono:FileText,titulo:"Pasá de la receta al presupuesto",texto:"Creá un presupuesto con el producto guardado. Revisá unidades, descuento y seña. Cuando el cliente lo acepte, convertilo en pedido.",ir:"Ver pedidos"},
  {ruta:"/pedidos",icono:PackageCheck,titulo:"Cerrá el pedido y revisá tu ganancia",texto:"Registrá los cobros y las fallas del pedido. Cuando lo entregues, compará en Rentabilidad el resultado con lo que habías calculado.",ir:"Terminar guía"},
];
function escuchar(fn:()=>void){
  window.addEventListener("capora-guia",fn);
  return ()=>window.removeEventListener("capora-guia",fn);
}
export function Guia({clave,nuevo}:{clave:string;nuevo:boolean}){
  const ruta=usePathname();
  const leer=()=>{try{return localStorage.getItem(clave)??(nuevo?"abierta":"cerrada")}catch{return "cerrada"}};
  const estado=useSyncExternalStore(escuchar,leer,()=>"cargando");
  const cambiar=(valor:string)=>{
    try{localStorage.setItem(clave,valor)}catch{}
    window.dispatchEvent(new Event("capora-guia"));
  };
  const i=pasos.findIndex(p=>p.ruta===ruta);
  if(i<0||estado==="cargando")return null;
  if(estado!=="abierta")return i===0?<button type="button" onClick={()=>cambiar("abierta")}
    className="flex cursor-pointer items-center gap-2 self-start text-sm font-medium text-brand-text"><BookOpen size={16}/> Recorrer Capora</button>:null;
  const paso=pasos[i];
  return <aside aria-label="Guía de Capora" className="glass relative isolate overflow-hidden rounded-[24px] p-5 sm:p-6 print:hidden">
    <div aria-hidden className="absolute -top-28 -right-16 -z-10 size-80 rounded-full bg-brand opacity-[0.12] blur-3xl"/>
    <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-brand-text">
      <paso.icono size={18}/> TU PRIMER PEDIDO · {i+1} DE {pasos.length}
      <button type="button" className="ml-auto cursor-pointer rounded-full p-2 hover:bg-surface-sunken" aria-label="Cerrar guía" onClick={()=>cambiar("cerrada")}><X size={17}/></button>
    </div>
    <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{paso.titulo}</h2>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-muted">{paso.texto}</p>
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <div className="mr-auto flex gap-1" aria-hidden>{pasos.map((p,j)=><span key={p.ruta} className={"h-1.5 w-4 rounded-full sm:w-7 "+(j<=i?"bg-brand":"bg-surface-sunken")}/>)}</div>
      {i>0&&<Link className="text-sm font-medium" href={pasos[i-1].ruta}>Atrás</Link>}
      <Link className={buttonVariants({variant:"primary",size:"sm"})} href={pasos[i+1]?.ruta??"/rentabilidad"} onClick={()=>{if(i===pasos.length-1)cambiar("cerrada")}}>{paso.ir}<ArrowRight size={15}/></Link>
    </div>
  </aside>;
}
