"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sesion } from "@/lib/datos/leer";
import { esPreview, habilitado, leerPlan, facturar } from "@/lib/datos/suscripcion";
import { acuerdo, proveedor } from "@/lib/mercadopago";

export async function registrarImportacion(operacion:string){
  const {supabase,tallerId}=await sesion();
  if(!z.uuid().safeParse(operacion).success) return "Reintentá la importación.";
  const {error}=await supabase.rpc("registrar_3mf",{p_taller:tallerId,p_operacion:operacion});
  if(error) return error.code==="P5100" ? "Llegaste a 10 archivos este mes. Podés seguir a mano o revisar Mi plan." : "No se pudo registrar el archivo. Probá de nuevo.";
}

async function checkout(taller:string,email:string,precio:number){
  const anterior=await facturar(taller,{accion:"actual"});
  if(anterior.contrato && anterior.estado!=="pendiente") throw Error("Ya hay un contrato");
  const referencia=anterior.referencia||crypto.randomUUID();
  if(!anterior.contrato) await facturar(taller,{accion:"reservar",referencia,precio});
  let mp;
  if(anterior.contrato) mp=acuerdo.parse(await proveedor("preapproval/"+anterior.contrato));
  else{
    try{
      mp=acuerdo.parse(await proveedor("preapproval","POST",{
        reason:"Capora Pro mensual",payer_email:email,external_reference:referencia,status:"pending",
        back_url:new URL("/plan?aviso=volver",process.env.CAPORA_SITIO).href,
        auto_recurring:{frequency:1,frequency_type:"months",transaction_amount:precio,currency_id:"ARS"},
      },referencia));
    }catch(e){
      await facturar(taller,{accion:"abandonar",referencia});
      throw e;
    }
    await facturar(taller,{accion:"asociar",referencia,contrato:mp.id});
  }
  if(mp.external_reference!==referencia||!mp.init_point||mp.status!=="pending")throw Error("Esperando pago");
  const url=new URL(mp.init_point);
  if(url.protocol!=="https:"||!["www.mercadopago.com.ar","www.mercadopago.com"].includes(url.hostname))throw Error("Destino inválido");
  return url.href;
}

export async function gestionar(datos:FormData){
  const {supabase,tallerId,usuario}=await sesion();
  const plan=await leerPlan();
  const accion=String(datos.get("accion"));
  if(!plan.duenio) redirect("/plan?aviso=error");
  let destino="/plan?aviso="+encodeURIComponent(accion);
  try{
    if(["invitar","canjear","garantia"].includes(accion)){
      const codigo=accion==="invitar"?z.uuid().parse(String(datos.get("codigo")).trim()):null;
      const {error}=await supabase.rpc("beneficio",{t:tallerId,accion,codigo});
      if(error)throw error;
    }else if(esPreview() && ["pro","prueba","maker","cancelar"].includes(accion)){
      const {error}=await supabase.rpc("simular_plan_5b",{t:tallerId,accion});
      if(error)throw error;
    }else if(habilitado() && accion==="pro" && usuario.email && Number(datos.get("precio"))===plan.precio){
      destino=await checkout(tallerId,usuario.email,plan.precio);
    }else if(habilitado() && accion==="cancelar"){
      const {contrato}=await facturar(tallerId,{accion:"actual"});
      if(!contrato)throw Error("Sin contrato");
      const fin=acuerdo.parse(await proveedor("preapproval/"+contrato,"PUT",{status:"cancelled"}));
      if(fin.id!==contrato||fin.status!=="cancelled")throw Error("Baja pendiente");
      await facturar(tallerId,{accion:"cancelar",contrato});
    }else throw Error("Revisá la opción elegida");
  }catch{destino="/plan?aviso=error";}
  revalidatePath("/","layout");
  redirect(destino);
}
