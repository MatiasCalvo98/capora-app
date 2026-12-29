"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sesion } from "@/lib/datos/leer";
import { esPreview, habilitado, leerPlan, facturar } from "@/lib/datos/suscripcion";
import { acuerdo, enlacePago, mensualidad, proveedor, SolicitudRechazada } from "@/lib/mercadopago";
import { revisarLote } from "@/lib/datos/conciliar";
import { PRECIO_FOUNDER } from "@/lib/suscripcion";
import { puedeContratar } from "@/lib/datos/piloto";
import { medirInicio } from "@/lib/meta/servidor";

export async function verificarPago(){
  if(!habilitado()) return;
  const {tallerId}=await sesion();
  const plan=await leerPlan();
  if(!plan.duenio||!tallerId||!["pendiente","activo"].includes(plan.renovacion??"")) return;
  const resultado=await revisarLote(tallerId);
  if(resultado.acreditado||resultado.cerrado) revalidatePath("/","layout");
}

export async function registrarImportacion(operacion:string){
  const {supabase,tallerId}=await sesion();
  if(!z.uuid().safeParse(operacion).success) return "Reintentá la importación.";
  const {error}=await supabase.rpc("registrar_3mf",{p_taller:tallerId,p_operacion:operacion});
  if(error) return error.code==="P5100" ? "Llegaste a 10 archivos este mes. Podés seguir a mano o revisar Mi plan." : "No se pudo registrar el archivo. Probá de nuevo.";
}

function enlaceDelVendedor(datos:unknown,referencia:string,precio:number,contrato:string|null){
  const cuenta=z.object({
    collector_id:z.union([z.string(),z.number().int()]),
    application_id:z.union([z.string(),z.number().int()]),
    live_mode:z.boolean().nullish()
  }).parse(datos);
  const productivo=process.env.VERCEL_ENV==="production";
  const mp=enlacePago(datos,referencia,precio,contrato);
  if(String(cuenta.collector_id)!==process.env.MP_VENDEDOR_ID||
    String(cuenta.application_id)!==process.env.MP_APLICACION_ID||
    (cuenta.live_mode!=null&&cuenta.live_mode!==productivo)||
    (productivo&&new URL(mp.url).hostname.startsWith("sandbox."))) throw Error("Cuenta de cobro incorrecta");
  return mp;
}

async function checkout(taller:string,email:string,precio:number){
  const anterior=await facturar(taller,{accion:"actual"});
  if(anterior.referencia && (anterior.estado!=="pendiente"||anterior.precio!==precio))
    throw Error("Revisá el plan vigente");
  const referencia=anterior.referencia||crypto.randomUUID();
  if(anterior.contrato){
    const datos=await proveedor("preapproval/"+anterior.contrato);
    return {url:enlaceDelVendedor(datos,referencia,precio,anterior.contrato).url,referencia};
  }
  if(!anterior.referencia) await facturar(taller,{accion:"reservar",referencia,precio});
  let datos;
  try{
    datos=await proveedor("preapproval","POST",{
      reason:precio===PRECIO_FOUNDER?"Capora Pro fundador · Hasta 6 pagos mensuales":"Capora Pro mensual",
      payer_email:email,external_reference:referencia,status:"pending",
      back_url:new URL("/plan?aviso=volver",process.env.CAPORA_SITIO).href,
      auto_recurring:mensualidad(precio),
    },referencia);
  }catch(e){
    // Si perdimos la respuesta, conservar la reserva y reusar la clave de idempotencia.
    if(e instanceof SolicitudRechazada && !anterior.referencia)
      await facturar(taller,{accion:"abandonar",referencia});
    throw e;
  }
  const mp=enlaceDelVendedor(datos,referencia,precio,null);
  await facturar(taller,{accion:"asociar",referencia,contrato:mp.id});
  return {url:mp.url,referencia};
}

export async function gestionar(datos:FormData){
  const {supabase,tallerId,usuario}=await sesion();
  const plan=await leerPlan();
  const accion=String(datos.get("accion"));
  if(!plan.duenio) redirect("/plan?aviso=error");
  let destino="/plan?aviso="+encodeURIComponent(accion);
  try{
    if(accion==="avisos"){
      const recibir=z.enum(["true","false"]).parse(datos.get("recibir"))==="true";
      const {error}=await supabase.rpc("avisos_plan",{t:tallerId,recibir});
      if(error)throw error;
    }else if(["invitar","canjear","garantia"].includes(accion)){
      const codigo=accion==="invitar"?z.uuid().parse(String(datos.get("codigo")).trim()):null;
      const {error}=await supabase.rpc("beneficio",{t:tallerId,accion,codigo});
      if(error)throw error;
    }else if(esPreview() && ["pro","prueba","maker","cancelar","ultimos","pendiente","sexta","regular","rechazo"].includes(accion)){
      const {error}=await supabase.rpc("simular_plan_5b",{t:tallerId,accion});
      if(error)throw error;
    }else if(accion==="pro" && usuario.email && puedeContratar({usuario,tallerId},plan) && Number(datos.get("precio"))===plan.precio){
      const pago=await checkout(tallerId,usuario.email,plan.precio);
      destino=pago.url;
      await medirInicio(usuario,pago.referencia,plan.precio);
    }else if(habilitado() && accion==="cancelar"){
      const {contrato,referencia}=await facturar(tallerId,{accion:"actual"});
      if(!contrato)throw Error("Sin contrato");
      const fin=acuerdo.parse(await proveedor("preapproval/"+contrato,"PUT",{status:"cancelled"}));
      if(fin.id!==contrato||fin.external_reference!==referencia||fin.status!=="cancelled")throw Error("Baja pendiente");
      await facturar(tallerId,{accion:"cancelar",contrato});
    }else throw Error("Revisá la opción elegida");
  }catch{destino="/plan?aviso=error";}
  revalidatePath("/","layout");
  redirect(destino);
}
