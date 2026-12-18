"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { medir } from "@/app/(publico)/metricas";

export function ActividadTaller(){
  const ruta=usePathname();
  useEffect(()=>{
    const registrar=()=>{if(document.visibilityState==="visible") medir("actividad");};
    registrar();
    document.addEventListener("visibilitychange",registrar);
    return ()=>document.removeEventListener("visibilitychange",registrar);
  },[ruta]);
  return null;
}
