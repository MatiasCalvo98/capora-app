import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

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

export async function proveedor(ruta:string,metodo="GET",datos?:object,referencia?:string):Promise<unknown>{
  const token=process.env.MP_ACCESS_TOKEN;
  if(!token||process.env.CAPORA_COBROS!=="mercadopago") throw Error("Cobros desactivados");
  const respuesta=await fetch("https://api.mercadopago.com/"+ruta,{
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",...(referencia?{"X-Idempotency-Key":referencia}:{})},
    signal:AbortSignal.timeout(10000),method:metodo,cache:"no-store",redirect:"error",
    body:datos?JSON.stringify(datos):undefined,
  });
  if(!respuesta.ok) throw Error("No se pudo conciliar la suscripción");
  return respuesta.json();
}
