import { useEffect, useState } from "react";

export function useVivo<T>(usuarios:string|null="", pausa=false) {
  const [estado,set]=useState<{clave:string;datos?:T;error?:string}>();
  const [version,recargar]=useState(0);
  useEffect(()=>{
    if(usuarios===null||pausa)return;
    const clave=usuarios;
    let espera:ReturnType<typeof setTimeout>;
    let pendiente:AbortController|undefined;
    let fallas=0;
    function detener(){clearTimeout(espera);pendiente?.abort();}
    async function leer(){
      detener();
      if(document.visibilityState!=="visible")return;
      const solicitud=new AbortController();
      pendiente=solicitud;
      const timer=setTimeout(()=>solicitud.abort("tiempo"),8000);
      try{
        const r=await fetch("/admin/vivo",{cache:"no-store",redirect:"manual",signal:solicitud.signal,
          headers:clave?{"x-capora-usuarios":clave}:{}});
        if(solicitud.signal.aborted)return;
        if(r.status===401||r.status===403||r.type==="opaqueredirect"){
          set({clave,error:"Verificá tu acceso de administrador para continuar."});
          return;
        }
        if(!r.ok)throw Error();
        const datos:T=await r.json();
        if(solicitud.signal.aborted)return;
        set({clave,datos});
        fallas=0;
      }catch{
        if(solicitud.signal.aborted&&solicitud.signal.reason!=="tiempo")return;
        fallas++;
        set({clave,error:"Se interrumpió la actualización. Reintentando…"});
      }finally{clearTimeout(timer);}
      espera=setTimeout(leer,Math.min(60000,(clave?30000:15000)*2**fallas));
    }
    void leer();
    document.addEventListener("visibilitychange",leer);
    return ()=>{detener();document.removeEventListener("visibilitychange",leer);};
  },[usuarios,pausa,version]);
  return {datos:estado?.clave===usuarios?estado?.datos:undefined,
    error:estado?.clave===usuarios?estado?.error:undefined,actualizar:()=>recargar(v=>v+1)};
}
