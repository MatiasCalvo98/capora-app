"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { permiteMedir, seccionDe, type SeccionViva } from "@/lib/presencia";
import { sesion, etiqueta } from "@/app/(publico)/metricas";

export function Presencia({pagina}:{pagina?:SeccionViva}){
  const ruta=usePathname();
  const seccion=pagina??seccionDe(ruta);
  useEffect(()=>{
    if(!seccion||!permiteMedir(navigator))return;
    const sitio=seccion;
    let ultima=Date.now(),enCurso=false;
    const activar=()=>{ultima=Date.now();};
    const eventos=["pointerdown","keydown","scroll","touchstart"];
    const params=new URLSearchParams(location.search);
    async function enviar(){
      if(enCurso||document.visibilityState!=="visible"||!permiteMedir(navigator))return;
      enCurso=true;
      try{
        const id=sesion();
        const utm=["utm_source","utm_campaign","utm_content"].map(k=>etiqueta(params.get(k)));
        if(utm.some(Boolean)) localStorage.setItem("capora-fuente",[id,...utm].join("|"));
        const [owner,origen,campana,anuncio]=(localStorage.getItem("capora-fuente")??"").split("|");
        await fetch("/descubri/pulso",{method:"POST",referrerPolicy:"no-referrer",
          signal:AbortSignal.timeout(6000),headers:{
            "x-capora-sesion":id,"x-capora-seccion":sitio,
            "x-capora-inactivo":String(Math.max(0,Math.min(600,Math.floor((Date.now()-ultima)/1000)))),
            ...(owner===id?{"x-capora-origen":etiqueta(origen),"x-capora-campana":etiqueta(campana),"x-capora-anuncio":etiqueta(anuncio)}:{}),
          }});
      }catch{ /* Una señal perdida no debe interrumpir el taller. */ }
      finally{enCurso=false;}
    }
    const volver=()=>{if(document.visibilityState==="visible"){activar();void enviar();}};
    const inicial=setTimeout(enviar,250);
    const intervalo=setInterval(enviar,30000);
    document.addEventListener("visibilitychange",volver);
    window.addEventListener("pageshow",volver);
    eventos.forEach(e=>window.addEventListener(e,activar,{passive:true}));
    return ()=>{
      clearTimeout(inicial);clearInterval(intervalo);
      document.removeEventListener("visibilitychange",volver);
      window.removeEventListener("pageshow",volver);
      eventos.forEach(e=>window.removeEventListener(e,activar));
    };
  },[ruta,seccion]);
  return null;
}
