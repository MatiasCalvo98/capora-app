import { acuerdo, factura, firmaValida, proveedor, validarCuota } from "@/lib/mercadopago";
import { facturar, habilitado } from "@/lib/datos/suscripcion";
import { acreditar, coincideNotificacion, revisarPagoRegistrado } from "@/lib/datos/conciliar";
import { cuotaDePago } from "@/lib/conciliacion";

export async function POST(request:Request){
  if(!habilitado()) return new Response(null,{status:404});
  const url=new URL(request.url);
  const id=url.searchParams.get("data.id")??"";
  if(!firmaValida(request.headers.get("x-signature")??"",request.headers.get("x-request-id")??"",id,process.env.MP_WEBHOOK_SECRET!))
    return new Response(null,{status:401});
  const tipo=url.searchParams.get("type");
  try{
    if(tipo==="subscription_preapproval"){
      const mp=acuerdo.parse(await proveedor("preapproval/"+id));
      const local=await facturar(null,{accion:"consultar",contrato:id});
      if(mp.id!==id || local.referencia!==mp.external_reference) return new Response(null,{status:409});
      if(mp.status==="cancelled"||mp.status==="paused")
        await facturar(null,{accion:mp.status==="paused"?"pausar":"cancelar",contrato:id});
    }
    if(tipo==="subscription_authorized_payment"||tipo==="payment"){
      if(tipo==="payment"){
        const estado=await revisarPagoRegistrado(id);
        if(estado!==null) return new Response(null,{status:estado==="revision"?409:200});
      }
      const encontrada=tipo==="payment"?await cuotaDePago(id,proveedor):undefined;
      if(encontrada===null) return new Response(null,{status:200});
      if(encontrada===false) return new Response(null,{status:409});
      const idCuota=encontrada?.id??id;
      const datos=await proveedor("authorized_payments/"+idCuota);
      const cuota=factura.parse(datos);
      if(cuota.id!==idCuota||(encontrada&&(cuota.preapproval_id!==encontrada.preapproval_id||cuota.payment?.id!==id)))
        return new Response(null,{status:409});
      const contrato=cuota.preapproval_id;
      const devuelta=cuota.payment?.status==="refunded"||cuota.payment?.status==="charged_back";
      if(cuota.payment&&tipo==="subscription_authorized_payment"){
        const estado=await revisarPagoRegistrado(cuota.payment.id,contrato);
        if(estado!==null){
          const inconsistente=estado==="revision"||(devuelta&&estado==="sinCambios");
          return new Response(null,{status:inconsistente?409:200});
        }
      }
      // Si el reintegro se adelantó a una acreditación en curso, pedir reintento.
      if(devuelta) return new Response(null,{status:409});
      const local=await facturar(null,{accion:"consultar",contrato});
      if(validarCuota(cuota,contrato,local.precio)){
        if(!await coincideNotificacion({...local,contrato},datos)) return new Response(null,{status:409});
        await acreditar({...local,contrato},cuota.payment!.id,null);
      }else if(cuota.payment?.status==="approved") return new Response(null,{status:409});
    }
    return new Response(null,{status:200});
  }catch{
    return new Response(null,{status:503});
  }
}
