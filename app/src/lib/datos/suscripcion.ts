import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/supabase/env";
import { type MiPlan } from "@/lib/suscripcion";
import { sesion } from "./sesion";

export function esPreview(){
  return process.env.CAPORA_COBROS==="simulador" && !!process.env.CAPORA_CLAVE_PREVIEW &&
    !!supabaseUrl && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(supabaseUrl);
}
export const habilitado = () => process.env.VERCEL_ENV!=="preview" && process.env.CAPORA_COBROS==="mercadopago" &&
  !!process.env.MP_ACCESS_TOKEN && !!process.env.MP_WEBHOOK_SECRET && !!process.env.CAPORA_SERVICE_KEY &&
  !!process.env.CAPORA_SITIO?.startsWith("https://") && !!supabaseUrl?.startsWith("https://");

export const leerPlan=cache(async():Promise<MiPlan>=>{
  const {supabase,tallerId}=await sesion();
  const {data,error}=await supabase.rpc("mi_plan",{p_taller:tallerId});
  if(error||!data) throw new Error("No pudimos verificar el plan del taller.");
  return data;
});

export async function facturar(taller:string|null,datos:Record<string,unknown>){
  if(!habilitado()) throw new Error("Cobros no configurados");
  const cliente=createClient(supabaseUrl!,process.env.CAPORA_SERVICE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await cliente.rpc("facturacion",{p_taller:taller,p_datos:datos});
  if(error||!data) throw new Error("Revisá el estado de tu suscripción.");
  return data as {contrato:string|null;precio:number;referencia:string;cuotas:number;estado:string};
}
