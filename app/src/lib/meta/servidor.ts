import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { supabaseUrl } from "@/lib/supabase/env";
import { configurado, enviar, eventoMeta, huella, identificadores, visitante } from "./eventos";

type Usuario={id:string;email?:string};

async function atribuir(accion:string,d:object){
  const clave=process.env.CAPORA_SERVICE_KEY;
  if(!clave || !supabaseUrl) throw Error("Falta configuración de atribución");
  const db=createClient(supabaseUrl,clave,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
  const {data,error}=await db.rpc("atribuir_meta",{accion,d}).abortSignal(AbortSignal.timeout(2000));
  if(error) throw Error("Atribución no disponible");
  return data;
}

export function opcional(tarea:()=>Promise<unknown>){
  if(!configurado()) return;
  after(async()=>{
    try {await tarea();}
    catch {console.warn("No se pudo completar la medición de Meta.");}
  });
}

async function contexto(usuario:Usuario){
  const jar=await cookies();
  return visitante(await headers(),k=>jar.get(k)?.value,usuario);
}

export function medirAlta(usuario:Usuario){
  opcional(async()=>{
    const visita=await contexto(usuario);
    if(!visita) return;
    const alta=await atribuir("alta",{usuario:usuario.id});
    if(!alta) return;
    const eventos=[eventoMeta({nombre:"CompleteRegistration"},huella("alta:"+usuario.id),visita.datos)];
    if(alta.prueba) eventos.push(eventoMeta({nombre:"StartTrial"},huella("prueba:"+usuario.id),visita.datos));
    await enviar(eventos);
  });
}

// Guardar el consentimiento antes de salir a MP. Un webhook nunca representa al navegador.
export async function medirInicio(usuario:Usuario,referencia:string,precio:number){
  if(!configurado()) return;
  try{
    const visita=await contexto(usuario);
    const registrado=await atribuir("inicio",{usuario:usuario.id,referencia,...visita});
    if(visita && registrado) opcional(()=>enviar([
      eventoMeta({nombre:"InitiateCheckout",precio},huella("inicio:"+referencia),visita.datos),
    ]));
  } catch {console.warn("Medición del inicio de pago no disponible.");}
}

export async function revocar(permiso:string){
  if(process.env.VERCEL_ENV==="production" && z.uuid().safeParse(permiso).success)
    await atribuir("revocar",{permiso});
}

const lote=z.array(z.object({
  referencia:z.uuid(),precio:z.number().positive(),fecha:z.number().int(),datos:identificadores,
}));

export function medirSuscripciones(referencia?:string){
  opcional(async()=>{
    const pendientes=lote.parse(await atribuir("pendientes",{referencia}));
    const confirmado=await enviar(pendientes.map(p=>eventoMeta(
      {nombre:"Subscribe",precio:p.precio},huella("pago:"+p.referencia),p.datos,p.fecha
    )));
    if(confirmado) await Promise.all(pendientes.map(p=>atribuir("enviado",{referencia:p.referencia})));
  });
}
