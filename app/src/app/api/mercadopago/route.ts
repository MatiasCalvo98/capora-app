import { acuerdo, factura, firmaValida, proveedor, validarCuota } from "@/lib/mercadopago";
import { facturar, habilitado } from "@/lib/datos/suscripcion";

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
    if(tipo==="subscription_authorized_payment"){
      const cuota=factura.parse(await proveedor("authorized_payments/"+id));
      if(cuota.id!==id) return new Response(null,{status:409});
      const contrato=cuota.preapproval_id;
      const local=await facturar(null,{accion:"consultar",contrato});
      if(cuota.payment?.status==="refunded"||cuota.payment?.status==="charged_back"){
        await facturar(null,{accion:"reintegrar",contrato,pago:cuota.payment.id});
      }else if(validarCuota(cuota,contrato,local.precio)){
        const r=await facturar(null,{accion:"pago",contrato,pago:cuota.payment!.id,precio:local.precio});
        if(local.precio===11900 && r.cuotas>=6 && local.estado!=="cancelado"){
          // No aumentar automáticamente una autorización de menor importe.
          const fin=acuerdo.parse(await proveedor("preapproval/"+contrato,"PUT",{status:"cancelled"}));
          if(fin.id!==contrato||fin.external_reference!==local.referencia||fin.status!=="cancelled") throw Error("Baja pendiente");
          await facturar(null,{accion:"cancelar",contrato});
        }
        await facturar(null,{accion:"premiar"});
      }else if(cuota.payment?.status==="approved") return new Response(null,{status:409});
    }
    return new Response(null,{status:200});
  }catch{
    return new Response(null,{status:503});
  }
}
