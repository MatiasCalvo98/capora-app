"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function EsperarPago(){
  const router=useRouter();
  const [demora,avisar]=useState(false);
  useEffect(()=>{
    const intentos=[2500,6000,12000,22000].map(ms=>setTimeout(()=>router.refresh(),ms));
    const limite=setTimeout(()=>avisar(true),25000);
    return ()=>{intentos.forEach(clearTimeout);clearTimeout(limite)};
  },[router]);
  return <p role="status" className="glass rounded-xl p-4 text-sm">
    {demora?"Todavía no se confirmó el pago. Si ya lo autorizaste, no lo repitas. ":"Esperando la confirmación de Mercado Pago… "}
    {demora&&<button type="button" className="font-semibold text-brand-text" onClick={()=>router.refresh()}>Revisar de nuevo</button>}
  </p>;
}
