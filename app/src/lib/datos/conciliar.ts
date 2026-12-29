import { conciliar, reserva, verificarReintegro, type CuotaRegistrada, type Reserva } from "@/lib/conciliacion";
import { MESES_FOUNDER, PRECIO_FOUNDER } from "@/lib/suscripcion";
import { acuerdo, proveedor } from "@/lib/mercadopago";
import { consultarCuotas, facturar, habilitado, tomarRevisiones } from "./suscripcion";
import { medirSuscripciones } from "@/lib/meta/servidor";

type Origen=Pick<Reserva,"contrato"|"referencia"> & {precio:number};

function cuenta(){
  return {
    vendedor:process.env.MP_VENDEDOR_ID!,aplicacion:process.env.MP_APLICACION_ID!,
    productivo:process.env.VERCEL_ENV==="production"
  };
}

export async function coincideNotificacion(local:Origen,cuota:unknown){
  const resultado=await conciliar(reserva.parse({...local,pagos:[]}),cuenta(),proveedor,cuota);
  return resultado.estado==="confirmado";
}

// Solo registra un movimiento ya confirmado. Nunca solicita dinero al proveedor.
async function sincronizarCuota(local:CuotaRegistrada){
  const estado=await verificarReintegro(local,cuenta(),proveedor);
  if(estado==="reintegrado"){
    await facturar(null,{accion:"reintegrar",contrato:local.contrato,pago:local.pago});
  }
  return estado;
}

export async function revisarPagoRegistrado(pago:string,contrato?:string){
  const [local]=await consultarCuotas(pago);
  if(!local) return null;
  if(local.pago!==pago||(contrato!==undefined&&contrato!==local.contrato)) return "revision";
  return sincronizarCuota(local);
}

export async function revisarReintegros(){
  const cuotas=await consultarCuotas(null);
  const resumen={total:cuotas.length,reintegrado:0,revision:0,error:0,sinCambios:0,repetido:0};
  const resultados=await Promise.allSettled(cuotas.map(sincronizarCuota));
  for(const r of resultados) resumen[r.status==="fulfilled"?r.value:"error"]++;
  return resumen;
}

async function cerrarPromocion({contrato,referencia}:Origen,consultar=false){
  if(consultar){
    const actual=acuerdo.parse(await proveedor("preapproval/"+contrato));
    if(actual.id!==contrato||actual.external_reference!==referencia) throw Error("Contrato incorrecto");
    if(actual.status==="cancelled"){
      await facturar(null,{accion:"cancelar",contrato});
      return;
    }
    if(actual.status!=="authorized") throw Error("Revisá el contrato");
  }
  const fin=acuerdo.parse(await proveedor("preapproval/"+contrato,"PUT",{status:"cancelled"}));
  if(fin.id!==contrato||fin.external_reference!==referencia||fin.status!=="cancelled") throw Error("Baja pendiente");
  await facturar(null,{accion:"cancelar",contrato});
}

// Tanto la notificación como el respaldo pasan por la misma transacción de facturación.
// La PK de pago y el bloqueo del contrato deciden quién acredita en caso de carrera.
export async function acreditar(local:Origen,pago:string,taller:string|null){
  const {contrato,precio}=local;
  const r=await facturar(taller,{accion:"pago",contrato,pago,precio});
  if(r.repetido) return false;
  if(r.cuotas===1) medirSuscripciones(local.referencia);
  if(precio===PRECIO_FOUNDER&&r.cuotas===MESES_FOUNDER) await cerrarPromocion(local);
  await facturar(null,{accion:"premiar"});
  return true;
}

async function revisar(local:Reserva,taller:string|null){
  if(local.precio===PRECIO_FOUNDER&&local.pagos.length===MESES_FOUNDER){
    // Reanudar una baja interrumpida después de acreditar la sexta cuota.
    await cerrarPromocion(local,true);
    return "cerrado";
  }
  const resultado=await conciliar(local,cuenta(),proveedor);
  if(resultado.estado!=="confirmado") return resultado.estado;
  return await acreditar(local,resultado.pago,taller)?"acreditado":"repetido";
}

export async function revisarLote(taller:string|null){
  if(!habilitado()) throw Error("Respaldo desactivado");
  const reservas=await tomarRevisiones(taller);
  const resumen={total:reservas.length,acreditado:0,repetido:0,pendiente:0,revision:0,cerrado:0,error:0};
  const resultados=await Promise.allSettled(reservas.map(local=>revisar(local,taller)));
  for(const r of resultados) resumen[r.status==="fulfilled"?r.value:"error"]++;
  return resumen;
}
