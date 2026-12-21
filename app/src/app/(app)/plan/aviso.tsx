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
export function Aviso({clave,titulo,accion}:{clave:string;titulo:string;accion:string}){
  const ruta=usePathname();
  const oculto=useSyncExternalStore(escuchar,()=>{
    try{return !!localStorage.getItem(clave)}catch{return false}
  },()=>true);
  if(ruta==="/plan"||oculto) return null;
  return <aside className="glass flex items-center gap-3 rounded-2xl px-4 py-3 text-[13px] print:hidden">
    <Clock3 size={17} className="shrink-0 text-brand-text"/>
    <div className="flex flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <span>{titulo}</span>
      <Link href="/plan" className="font-semibold text-brand-text">{accion} →</Link>
    </div>
    <button type="button" className="cursor-pointer rounded-full p-2 text-ink-muted hover:bg-surface-sunken" aria-label="Cerrar recordatorio"
      onClick={evento=>{
        try{localStorage.setItem(clave,"1");window.dispatchEvent(new Event("capora-plan"))}
        catch{evento.currentTarget.closest("aside")?.setAttribute("hidden","")}
      }}><X size={16}/></button>
  </aside>;
}
