import { z } from "zod";
import { admitir } from "../limite";
import { crearClienteServidor } from "@/lib/supabase/server";

const permitidos=new Set(["visita","cotizacion","continuar","actividad","calculadora"]);
const etiqueta=z.string().regex(/^[a-zA-Z0-9_-]{1,48}$/).refine(s=>!/[0-9]{8}/.test(s)).nullable().catch(null);

export async function POST(request: Request) {
  const h=request.headers;
  const tipo=h.get("x-capora-evento");
  const sesion=z.uuid().safeParse(h.get("x-capora-sesion"));
  if(h.get("sec-fetch-site")!=="same-origin"||!tipo||!permitidos.has(tipo)||!sesion.success){
    return new Response(null,{status:400});
  }
  if(h.get("dnt")!=="1"&&h.get("sec-gpc")!=="1"){
    if(!admitir(h,sesion.data)) return new Response(null,{status:429,headers:{"Retry-After":"60"}});
    try{
      const db=await crearClienteServidor();
      await db.rpc("medir_capora",{d:{tipo,sesion:sesion.data,
        origen:etiqueta.parse(h.get("x-capora-origen")),medio:etiqueta.parse(h.get("x-capora-medio")),
        campana:etiqueta.parse(h.get("x-capora-campana")),
        anuncio:etiqueta.parse(h.get("x-capora-anuncio")),
      }});
    }catch{
      // No registrar cabeceras, rutas ni datos de la cotización en logs de error.
    }
  }
  return new Response(null,{status:204});
}
