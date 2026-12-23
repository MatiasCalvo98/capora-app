import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/supabase/env";
import { type MiPlan } from "@/lib/suscripcion";
import { cuotaRegistrada, reserva } from "@/lib/conciliacion";
import { sesion } from "./sesion";

export function esPreview(){
  return process.env.CAPORA_COBROS==="simulador" && !!process.env.CAPORA_CLAVE_PREVIEW &&
    !!supabaseUrl && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(supabaseUrl);
}
// Pausar el checkout no debe devolver la oferta pública al mensaje de beta.
export function ofertaPublica(){
  return esPreview() || process.env.CAPORA_OFERTA==="publica" || process.env.CAPORA_CHECKOUT==="publico";
}
export const habilitado = () => process.env.VERCEL_ENV!=="preview" && process.env.CAPORA_COBROS==="mercadopago" &&
  /^\d+$/.test(process.env.MP_VENDEDOR_ID??"") && /^\d+$/.test(process.env.MP_APLICACION_ID??"") &&
  !!process.env.MP_ACCESS_TOKEN && !!process.env.MP_WEBHOOK_SECRET && !!process.env.CAPORA_SERVICE_KEY &&
  !!process.env.CAPORA_SITIO?.startsWith("https://") && !!supabaseUrl?.startsWith("https://");

export const leerPlan=cache(async():Promise<MiPlan>=>{
  const {supabase,tallerId}=await sesion();
  const {data,error}=await supabase.rpc("mi_plan",{p_taller:tallerId});
  if(error||!data) throw new Error("No pudimos verificar el plan del taller.");
  return data;
});

function servicio(){
  if(!habilitado()) throw new Error("Cobros no configurados");
  return createClient(supabaseUrl!,process.env.CAPORA_SERVICE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}

export async function tomarRevisiones(taller:string|null){
  const {data,error}=await servicio().rpc("tomar_revisiones",{p_taller:taller});
  if(error) throw new Error("No se pudieron consultar las cuotas pendientes.");
  return reserva.array().parse(data);
}

export async function consultarCuotas(pago:string|null){
  const {data,error}=await servicio().rpc("consultar_cuotas",{p_pago:pago});
  if(error) throw Error("No se pudieron consultar los pagos registrados");
  return cuotaRegistrada.array().max(pago===null?5:1).parse(data);
}

export async function facturar(taller:string|null,datos:Record<string,unknown>){
  const {data,error}=await servicio().rpc("facturacion",{p_taller:taller,p_datos:datos});
  if(error||!data) throw new Error("Revisá el estado de tu suscripción.");
  return data as {contrato:string|null;precio:number;referencia:string;cuotas:number;estado:string;repetido?:boolean};
}
