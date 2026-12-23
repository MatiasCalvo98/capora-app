"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock3, X } from "lucide-react";
import { useSyncExternalStore } from "react";

function escuchar(cambio:()=>void){
  window.addEventListener("storage",cambio);
  window.addEventListener("capora-plan",cambio);
  return ()=>{
    window.removeEventListener("storage",cambio);
    window.removeEventListener("capora-plan",cambio);
  };
}
const mejoras:Record<string,string>={
  calculadora:"¿Cotizás varias placas? Con Pro podés importar 3MF sin límite.",
  tienda:"Con Pro podés publicar todo el catálogo y recibir pedidos con carrito.",
  presupuestos:"Con Pro podés sumar tu logo al PDF y armar presupuestos sin límite.",
  produccion:"Con Pro podés planificar tandas en el calendario y vincular más impresoras compatibles.",
  rentabilidad:"Con Pro podés detectar qué productos perdieron margen y cuánto te costaron las fallas.",
  pedidos:"Con Pro podés reservar insumos y cargar pedidos sin límite.",
};
export function Aviso({clave:base,titulo,accion,maker}:{clave:string;titulo:string;accion:string;maker:boolean}){
  const ruta=usePathname();
  const seccion=ruta.split("/")[1];
  const mensaje=maker&&Object.hasOwn(mejoras,seccion)?mejoras[seccion]:null;
  const clave=mensaje?base+"."+seccion:base;
  const oculto=useSyncExternalStore(escuchar,()=>{
    try{return !!localStorage.getItem(clave)}catch{return false}
  },()=>true);
  if(ruta==="/plan"||oculto) return null;
  return <aside className="glass flex items-center gap-3 rounded-2xl px-4 py-3 text-[13px] print:hidden">
    <Clock3 size={17} className="shrink-0 text-brand-text"/>
    <div className="flex flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <span>{mensaje??titulo}</span>
      <Link href="/plan" className="font-semibold text-brand-text">{mensaje?"Ver Pro":accion} →</Link>
    </div>
    <button type="button" className="cursor-pointer rounded-full p-2 text-ink-muted hover:bg-surface-sunken" aria-label="Cerrar recordatorio"
      onClick={evento=>{
        try{localStorage.setItem(clave,"1");window.dispatchEvent(new Event("capora-plan"))}
        catch{evento.currentTarget.closest("aside")?.setAttribute("hidden","")}
      }}><X size={16}/></button>
  </aside>;
}
