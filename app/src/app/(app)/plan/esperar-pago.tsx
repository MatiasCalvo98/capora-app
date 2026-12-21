"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { verificarPago } from "./acciones";

export function EsperarPago({verificar}:{verificar:boolean}){
  const router=useRouter();
  const [demora,avisar]=useState(false);
  const ocupado=useRef(false);
  const revisar=useCallback(async()=>{
    if(ocupado.current) return;
    ocupado.current=true;
    try{
      if(verificar) await verificarPago();
    }catch{
      // El webhook o el siguiente intento pueden completar la acreditación.
    }finally{
      ocupado.current=false;
      router.refresh();
    }
  },[router,verificar]);
  useEffect(()=>{
    const intentos=[2500,6000,12000,22000].map(ms=>setTimeout(revisar,ms));
    const limite=setTimeout(()=>avisar(true),25000);
    return ()=>{intentos.forEach(clearTimeout);clearTimeout(limite)};
  },[revisar]);
  return <p role="status" className="glass rounded-xl p-4 text-sm">
    {demora?"Todavía no se confirmó el pago. Si ya lo autorizaste, no lo repitas. ":"Esperando la confirmación de Mercado Pago… "}
    {demora&&<button type="button" className="font-semibold text-brand-text" onClick={revisar}>Revisar de nuevo</button>}
  </p>;
}
