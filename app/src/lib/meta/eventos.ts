import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { z } from "zod";
import { formatoClic,formatoNavegador } from "./atribucion";

type Cuenta = { id:string; email?:string };
export type Evento =
  | {nombre:"ViewContent"; contenido:"Planes"|"Calculadora"}
  | {nombre:"CompleteRegistration"|"StartTrial"}
  | {nombre:"InitiateCheckout"|"Subscribe"; precio:number};

export function huella(valor:string){
  return createHash("sha256").update(valor).digest("hex");
}

const hash=z.string().regex(/^[0-9a-f]{64}$/);
export const identificadores=z.object({
  em:z.array(hash).length(1).optional(),
  external_id:z.array(hash).length(1).optional(),
  client_user_agent:z.string().min(1).max(512),
  client_ip_address:z.string().refine(v=>!!isIP(v)).optional(),
  fbc:z.string().regex(formatoClic).optional(),
  fbp:z.string().regex(formatoNavegador).optional(),
});
type Datos=z.infer<typeof identificadores>;

export function visitante(h:Headers, cookie:(nombre:string)=>string|undefined, usuario?:Cuenta){
  const permiso=cookie("capora-meta");
  if(!z.uuid().safeParse(permiso).success || h.get("dnt")==="1" || h.get("sec-gpc")==="1") return null;
  const ip=h.get("x-vercel-forwarded-for")?.split(",")[0].trim();
  const datos=identificadores.safeParse({
    client_user_agent:h.get("user-agent")?.slice(0,512),
    client_ip_address:ip&&isIP(ip)?ip:undefined,
    fbp:identificadores.shape.fbp.safeParse(cookie("_fbp")).data,
    fbc:identificadores.shape.fbc.safeParse(cookie("_fbc")).data,
    em:usuario?.email?[huella(usuario.email.trim().toLowerCase())]:undefined,
    external_id:usuario?[huella(usuario.id)]:undefined,
  });
  return datos.success?{permiso,datos:datos.data}:null;
}

export function eventoMeta(evento:Evento,id:string,datos:Datos,fecha=Math.floor(Date.now()/1000)){
  const contenido="contenido" in evento;
  const ruta=contenido?(evento.contenido==="Planes"?"/descubri":"/cotizar"):"precio" in evento?"/plan":"/ingresar";
  return {
    event_name:evento.nombre,event_time:fecha,event_id:id,action_source:"website",
    event_source_url:"https://capora3d.com"+ruta,user_data:datos,
    custom_data:contenido?{content_name:evento.contenido}:"precio" in evento?{currency:"ARS",value:evento.precio}:undefined,
  };
}

export function configurado(){
  return process.env.VERCEL_ENV==="production" && /^\d{6,22}$/.test(process.env.NEXT_PUBLIC_META_PIXEL_ID??"") &&
    !!process.env.META_CAPI_ACCESS_TOKEN;
}

export async function enviar(eventos:ReturnType<typeof eventoMeta>[]){
  if(!configurado()||!eventos.length) return false;
  try{
    const res=await fetch("https://graph.facebook.com/v27.0/"+process.env.NEXT_PUBLIC_META_PIXEL_ID+"/events",{
      method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3500),
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.META_CAPI_ACCESS_TOKEN},
      body:JSON.stringify({data:eventos}),
    });
    if(res.ok && (await res.json()).events_received===eventos.length) return true;
  }catch{ /* No registrar el cuerpo, el token ni la respuesta de Meta. */ }
  console.warn("Meta no confirmó la recepción de conversiones.");
  return false;
}
