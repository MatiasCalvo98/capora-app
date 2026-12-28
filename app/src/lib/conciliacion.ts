import { z } from "zod";
import { MESES_FOUNDER, PRECIO_FOUNDER, PRECIO_REGULAR } from "./suscripcion";
import { acuerdo, factura, validarCuota } from "./mercadopago";

const id=z.union([z.number().int().positive(),z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/)]).transform(String);
// Las cuotas históricas y sus reintegros se validan al importe original.
const precioContrato=z.literal([PRECIO_FOUNDER,PRECIO_REGULAR,15900]);
export const reserva=z.object({
  contrato:id,referencia:id,precio:precioContrato,pagos:z.array(id)
});
export type Reserva=z.infer<typeof reserva>;
export const cuotaRegistrada=reserva.omit({pagos:true}).extend({pago:id,reintegro:z.boolean()});
export type CuotaRegistrada=z.infer<typeof cuotaRegistrada>;
export type Cuenta={vendedor:string;aplicacion:string;productivo:boolean};
type Leer=(ruta:string)=>Promise<unknown>;
type Resultado={estado:"pendiente"}|{estado:"revision";motivos:string[]}|{estado:"confirmado";pago:string};

const suscripcion=acuerdo.extend({
  collector_id:id,application_id:id,payer_id:id.nullish(),live_mode:z.boolean().nullish(),
  auto_recurring:z.object({
    frequency:z.literal(1),frequency_type:z.literal("months"),currency_id:z.literal("ARS"),
    transaction_amount:z.coerce.number().positive(),repetitions:z.number().int().nullish()
  })
});
const pagina=z.object({
  paging:z.object({total:z.number().int().nonnegative()}).optional(),
  results:z.array(z.object({id,preapproval_id:id,payment:z.object({id:id.nullish(),status:z.string()}).nullish()}))
});
const detalle=factura.extend({external_reference:z.string().nullish()});
const cobro=z.object({
  id,collector_id:id,application_id:id.nullish(),payer:z.object({id:id.nullish()}).nullish(),
  external_reference:z.string(),status:z.string(),transaction_amount:z.number(),currency_id:z.string(),
  transaction_amount_refunded:z.number(),live_mode:z.boolean(),
  metadata:z.object({preapproval_id:id.nullish()}).nullish()
});
const revision=(...motivos:string[]):Resultado=>({estado:"revision",motivos});

function contratoValido(c:z.infer<typeof suscripcion>,local:Pick<Reserva,"contrato"|"referencia"|"precio">,cuenta:Cuenta){
  return c.id===local.contrato && c.external_reference===local.referencia && c.collector_id===cuenta.vendedor &&
    c.application_id===cuenta.aplicacion && c.auto_recurring.transaction_amount===local.precio &&
    (c.live_mode==null||c.live_mode===cuenta.productivo) &&
    (local.precio!==PRECIO_FOUNDER||c.auto_recurring.repetitions==null||c.auto_recurring.repetitions===MESES_FOUNDER);
}

function erroresPago(p:z.infer<typeof cobro>,local:Omit<CuotaRegistrada,"reintegro">,cuenta:Cuenta,comprador?:string){
  const motivos:string[]=[];
  if(p.id!==local.pago||p.external_reference!==local.referencia||
    (p.metadata?.preapproval_id!=null&&p.metadata.preapproval_id!==local.contrato)) motivos.push("referencia");
  if(p.collector_id!==cuenta.vendedor||(p.application_id!=null&&p.application_id!==cuenta.aplicacion)) motivos.push("vendedor");
  if(comprador!==undefined&&p.payer?.id!==comprador) motivos.push("comprador");
  if(p.live_mode!==cuenta.productivo) motivos.push("ambiente");
  if(comprador!==undefined&&(p.status!=="approved"||p.transaction_amount_refunded!==0)) motivos.push("estado");
  if(p.transaction_amount!==local.precio||p.currency_id!=="ARS") motivos.push("importe");
  return motivos;
}

// La cuota del listado puede seguir aprobada después de una devolución.
// Consultar el pago por su ID ya acreditado, incluso en contratos cancelados.
export async function verificarReintegro(local:CuotaRegistrada,cuenta:Cuenta,leer:Leer){
  if(local.reintegro) return "repetido";
  const respuesta=cobro.safeParse(await leer("v1/payments/"+local.pago));
  if(!respuesta.success||erroresPago(respuesta.data,local,cuenta).length) return "revision";
  const p=respuesta.data;
  if(p.status==="approved"&&p.transaction_amount_refunded===0) return "sinCambios";
  const total=p.status==="refunded"&&p.transaction_amount_refunded===local.precio;
  if(!total&&p.status!=="charged_back") return "revision";
  const mp=suscripcion.safeParse(await leer("preapproval/"+local.contrato));
  if(!mp.success||!contratoValido(mp.data,local,cuenta)||!mp.data.payer_id||
    mp.data.payer_id===cuenta.vendedor||p.payer?.id!==mp.data.payer_id) return "revision";
  return "reintegrado";
}

// El aviso payment identifica el pago, no la cuota. No elegir el primer resultado
// si el proveedor ignora un filtro o si la asociación es ambigua.
export async function cuotaDePago(pago:string,leer:Leer){
  const {results,paging}=pagina.parse(await leer("authorized_payments/search?payment_id="+pago+"&limit=2&offset=0"));
  if(!results.length&&!paging?.total) return null;
  if(results.length!==1||(paging&&paging.total!==1)||results[0].payment?.id!==pago) return false;
  return results[0];
}

// Solo el webhook puede pasar una cuota puntual, obtenida de la API tras validar la firma.
// Ni los datos de retorno del checkout ni el navegador eligen la reserva.
export async function conciliar(datos:Reserva,cuenta:Cuenta,leer:Leer,notificada?:unknown):Promise<Resultado>{
  const {contrato,precio,referencia,pagos}=reserva.parse(datos);
  const mp=suscripcion.safeParse(await leer("preapproval/"+contrato));
  if(!mp.success) return revision("contrato");
  const c=mp.data;
  if(!contratoValido(c,{contrato,referencia,precio},cuenta)) return revision("contrato");
  if(c.status!=="authorized") return {estado:"pendiente"};
  if(!c.payer_id||c.payer_id===cuenta.vendedor) return revision("comprador");

  async function comprobar(datos:unknown,idCuota:string,idPago:string):Promise<Resultado>{
    const cuota=detalle.safeParse(datos);
    if(!cuota.success||cuota.data.id!==idCuota||cuota.data.payment?.id!==idPago||
      (cuota.data.external_reference!=null&&cuota.data.external_reference!==referencia)||
      !validarCuota(cuota.data,contrato,precio)) return revision("cuota");

    const respuesta=cobro.safeParse(await leer("v1/payments/"+idPago));
    if(!respuesta.success) return revision("pago");
    const p=respuesta.data;
    const motivos=erroresPago(p,{pago:idPago,contrato,referencia,precio},cuenta,c.payer_id!);
    return motivos.length?revision(...motivos):{estado:"confirmado",pago:p.id};
  }
  if(notificada!==undefined){
    const q=detalle.parse(notificada);
    if(!q.payment) return revision("cuota");
    return comprobar(q,q.id,q.payment.id);
  }
  const conocidos=new Set(pagos);
  // Cada ejecución recupera como máximo una cuota. Releer el detalle evita acreditar
  // desde un listado viejo o un pago que ya se devolvió.
  let offset=0;
  for(let i=0;i<12;i++){
    const resultado=pagina.parse(await leer("authorized_payments/search?preapproval_id="+contrato+"&limit=15&offset="+offset));
    for(const fila of resultado.results){
      if(fila.preapproval_id!==contrato) return revision("contrato");
      if(fila.payment?.status!=="approved"||!fila.payment.id||conocidos.has(fila.payment.id)) continue;
      return comprobar(await leer("authorized_payments/"+fila.id),fila.id,fila.payment.id);
    }
    offset+=resultado.results.length;
    if(!resultado.results.length||offset>=(resultado.paging?.total??offset)) return {estado:"pendiente"};
  }
  return revision("paginacion");
}
