import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/server";
import { servicioAtencion } from "@/lib/datos/atencion";
import { etiquetaViva, publicas, seccionValida, zona } from "@/lib/presencia";
import { admitir } from "../limite";

export async function POST(request:Request){
  const h=request.headers;
  if(h.get("sec-fetch-site")!=="same-origin")return new Response(null,{status:403});
  if(h.get("dnt")==="1"||h.get("sec-gpc")==="1")return new Response(null,{status:204});
  const sesion=z.uuid().safeParse(h.get("x-capora-sesion"));
  const seccion=seccionValida.safeParse(h.get("x-capora-seccion"));
  const inactivo=z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().max(600)).safeParse(h.get("x-capora-inactivo"));
  if(!sesion.success||!seccion.success||!inactivo.success)return new Response(null,{status:400});
  if(!admitir(h,sesion.data,"presencia"))return new Response(null,{status:429});
  try{
    const cliente=await crearClienteServidor();
    const {data}=await cliente.auth.getClaims();
    const usuario=data?.claims.sub??null;
    if(!usuario&&!publicas.has(seccion.data))return new Response(null,{status:401});
    const {error}=await servicioAtencion().rpc("pulso_capora",{d:{
      sesion:sesion.data,seccion:seccion.data,usuario,inactivo:inactivo.data,
      origen:etiquetaViva.parse(h.get("x-capora-origen")),
      campana:etiquetaViva.parse(h.get("x-capora-campana")),
      anuncio:etiquetaViva.parse(h.get("x-capora-anuncio")),
      ...(process.env.VERCEL==="1"?zona(h):{}),
    }}).abortSignal(AbortSignal.timeout(3500));
    if(error)return new Response(null,{status:503});
  }catch{return new Response(null,{status:503});}
  return new Response(null,{status:204});
}
