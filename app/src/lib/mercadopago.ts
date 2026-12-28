import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { MESES_FOUNDER, PRECIO_FOUNDER, PRECIO_REGULAR } from "./suscripcion";

export function firmaValida(header:string,requestId:string,id:string,secreto:string,ahora=Date.now()){
  if(!secreto||!requestId||!/^[a-z0-9_-]{1,128}$/i.test(id)) return false;
  const {ts,v1}=Object.fromEntries(header.split(",").map(par=>par.trim().split("=")));
  if(!/^\d{10}(?:\d{3})?$/.test(ts)||!/^[a-f0-9]{64}$/i.test(v1)) return false;
  if(Math.abs(ahora-Number(ts)*(ts.length===10?1000:1))>300000) return false;
  const texto="id:"+id.toLowerCase()+";request-id:"+requestId+";ts:"+ts+";";
  return timingSafeEqual(Buffer.from(v1,"hex"),createHmac("sha256",secreto).update(texto).digest());
}

const identificador=z.union([z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/),z.number().int().positive()]).transform(String);
export const factura=z.object({
  id:identificador, preapproval_id:identificador, status:z.string(),currency_id:z.string(),
  transaction_amount:z.coerce.number().positive(),payment:z.object({id:identificador,status:z.string()}).nullish(),
});
export function validarCuota(datos:unknown,contrato:string,precio:number){
  const p=factura.safeParse(datos);
  return p.success && p.data.preapproval_id===contrato && p.data.currency_id==="ARS" &&
    p.data.transaction_amount===precio && p.data.status==="processed" && p.data.payment?.status==="approved";
}

export const acuerdo=z.object({id:identificador,external_reference:z.string(),status:z.string(),init_point:z.string().optional()});

// Validar las condiciones devueltas también al retomar un enlace pendiente.
export function mensualidad(precio:number){
  if(precio!==PRECIO_FOUNDER&&precio!==PRECIO_REGULAR)throw Error("Importe inválido");
  return {frequency:1,frequency_type:"months",transaction_amount:precio,currency_id:"ARS",
    ...(precio===PRECIO_FOUNDER?{repetitions:MESES_FOUNDER}:{})};
}

export function enlacePago(datos:unknown,referencia:string,precio:number,contrato:string|null){
  const mp=acuerdo.extend({
    init_point:z.url(),auto_recurring:z.object({
      frequency:z.literal(1),frequency_type:z.literal("months"),currency_id:z.literal("ARS"),
      transaction_amount:z.coerce.number().positive(),repetitions:z.number().int().nullish(),
      start_date:z.string().nullish(),end_date:z.string().nullish(),
    }),
  }).parse(datos);
  if(mp.external_reference!==referencia || (contrato && mp.id!==contrato) ||
    mp.status!=="pending" || mp.auto_recurring.transaction_amount!==precio)
    throw Error("Revisá las condiciones de la suscripción");
  const {repetitions,start_date,end_date}=mp.auto_recurring;
  if(precio===PRECIO_FOUNDER){
    // Algunas respuestas muestran la fecha calculada en lugar de repetitions.
    const duracion=start_date&&end_date?(Date.parse(end_date)-Date.parse(start_date))/86400000:NaN;
    if(repetitions!=null?repetitions!==MESES_FOUNDER:!(duracion>=150&&duracion<=185))
      throw Error("No se confirmó el límite de seis mensualidades");
  }
  const url=new URL(mp.init_point);
  if(url.protocol!=="https:"||url.username||url.password||url.port||
    !["www.mercadopago.com.ar","www.mercadopago.com","sandbox.mercadopago.com.ar"].includes(url.hostname))
    throw Error("Destino inválido");
  const destino=url.searchParams.get("preapproval_id");
  if(destino!==mp.id)throw Error("Enlace de otro contrato");
  return {id:mp.id,url:url.href};
}

export class SolicitudRechazada extends Error {}

export async function proveedor(ruta:string,metodo="GET",datos?:object,referencia?:string):Promise<unknown>{
  const token=process.env.MP_ACCESS_TOKEN;
  if(!token||process.env.CAPORA_COBROS!=="mercadopago") throw Error("Cobros desactivados");
  const respuesta=await fetch("https://api.mercadopago.com/"+ruta,{
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",...(referencia?{"X-Idempotency-Key":referencia}:{})},
    signal:AbortSignal.timeout(10000),method:metodo,cache:"no-store",redirect:"error",
    body:datos?JSON.stringify(datos):undefined,
  });
  if(metodo==="POST" && [400,422].includes(respuesta.status)) throw new SolicitudRechazada();
  if(!respuesta.ok) throw Error("No se pudo conciliar la suscripción");
  return respuesta.json();
}
