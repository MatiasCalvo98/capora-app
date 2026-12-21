import { beforeEach, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { POST } from "./route";
import { facturar } from "@/lib/datos/suscripcion";
import { proveedor } from "@/lib/mercadopago";

vi.mock("@/lib/datos/suscripcion",()=>({habilitado:()=>true,facturar:vi.fn()}));
vi.mock("@/lib/mercadopago",async ()=>({...await vi.importActual<typeof import("@/lib/mercadopago")>("../../../lib/mercadopago"),proveedor:vi.fn()}));
const contrato={contrato:"demo",referencia:"abc",precio:11900,estado:"activo",cuotas:5};
const cuota={id:25,status:"processed",preapproval_id:"demo",transaction_amount:"11900.00",currency_id:"ARS",payment:{id:44,status:"approved"}};
function aprobar(precio=11900,comprador=456){
  vi.mocked(proveedor).mockResolvedValueOnce({...cuota,transaction_amount:precio}).mockResolvedValueOnce({
    id:"demo",external_reference:"abc",status:"authorized",collector_id:123,payer_id:456,application_id:9,
    auto_recurring:{currency_id:"ARS",frequency:1,frequency_type:"months",transaction_amount:precio},
  }).mockResolvedValueOnce({
    id:44,external_reference:"abc",collector_id:123,payer:{id:comprador},live_mode:true,status:"approved",
    transaction_amount:precio,currency_id:"ARS",transaction_amount_refunded:0,
  });
}
function evento(firma=true,tipo="subscription_authorized_payment",id="25"){
  const ts=String(Math.floor(Date.now()/1000));
  const hash=createHmac("sha256","prueba").update("id:"+id+";request-id:test;ts:"+ts+";").digest("hex");
  return new Request("https://capora.example/api/mercadopago?data.id="+id+"&type="+tipo,{
    method:"POST",headers:{"x-signature":firma?"ts="+ts+",v1="+hash:"","x-request-id":"test"},
    body:JSON.stringify({precio:1,taller_id:"falso",status:"approved"}),
  });
}
beforeEach(ctx=>{
  vi.resetAllMocks();
  vi.stubEnv("MP_WEBHOOK_SECRET","prueba");
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("MP_VENDEDOR_ID","123");
  vi.stubEnv("MP_APLICACION_ID","9");
  ctx.onTestFinished(()=>{vi.unstubAllEnvs();});
  vi.mocked(facturar).mockResolvedValue(contrato);
});
it("descarta una firma inválida antes de consultar al proveedor",async()=>{
  expect((await POST(evento(false))).status).toBe(401);
  expect(proveedor).not.toHaveBeenCalled();
  expect(facturar).not.toHaveBeenCalled();
});
it("ignora los datos del cuerpo y no acredita un cobro pendiente",async()=>{
  vi.mocked(proveedor).mockResolvedValue({...cuota,status:"scheduled",payment:null});
  expect((await POST(evento())).status).toBe(200);
  expect(facturar).toHaveBeenCalledExactlyOnceWith(null,{accion:"consultar",contrato:"demo"});
});
it("acredita el pago confirmado y detiene la renovación después de la sexta cuota promocional",async()=>{
  aprobar();
  vi.mocked(proveedor).mockResolvedValueOnce({id:"demo",status:"cancelled",external_reference:"abc"});
  vi.mocked(facturar).mockResolvedValue({...contrato,cuotas:6});
  expect((await POST(evento())).status).toBe(200);
  expect(facturar).toHaveBeenCalledWith(null,{accion:"pago",precio:11900,contrato:"demo",pago:"44"});
  expect(proveedor).toHaveBeenCalledWith("preapproval/demo","PUT",{status:"cancelled"});
  expect(facturar).toHaveBeenCalledWith(null,{accion:"cancelar",contrato:"demo"});
});
it("pide reintento ante una caída del proveedor y no actualiza el taller",async()=>{
  vi.mocked(proveedor).mockRejectedValue(new Error("sin conexión"));
  expect((await POST(evento())).status).toBe(503);
  expect(facturar).not.toHaveBeenCalled();
});
it("si Mercado Pago confirma la baja de otro contrato, pide reintento sin dar de baja el local",async()=>{
  aprobar();
  vi.mocked(proveedor).mockResolvedValueOnce({id:"otro",status:"cancelled",external_reference:"abc"});
  vi.mocked(facturar).mockResolvedValue({...contrato,cuotas:6});
  expect((await POST(evento())).status).toBe(503);
  expect(facturar).not.toHaveBeenCalledWith(null,{accion:"cancelar",contrato:"demo"});
});
it("un pago rechazado no acredita Pro y un reintegro se concilia por su identificador",async()=>{
  vi.mocked(proveedor).mockResolvedValueOnce({...cuota,payment:{id:44,status:"rejected"}})
    .mockResolvedValueOnce({...cuota,payment:{id:44,status:"refunded"}});
  expect((await POST(evento())).status).toBe(200);
  expect(facturar).toHaveBeenCalledTimes(1);
  expect((await POST(evento())).status).toBe(200);
  expect(facturar).toHaveBeenLastCalledWith(null,{accion:"reintegrar",contrato:"demo",pago:"44"});
});
it("la sexta cuota regular no corta la renovación",async()=>{
  aprobar(15900);
  vi.mocked(facturar).mockResolvedValue({...contrato,precio:15900,cuotas:6});
  expect((await POST(evento())).status).toBe(200);
  expect(proveedor).toHaveBeenCalledTimes(3);
  expect(facturar).toHaveBeenCalledWith(null,{accion:"pago",contrato:"demo",pago:"44",precio:15900});
});

it("un aviso tardío firmado no acredita el pago con otro comprador",async()=>{
  aprobar(11900,789);
  expect((await POST(evento())).status).toBe(409);
  expect(proveedor).toHaveBeenLastCalledWith("v1/payments/44");
  expect(facturar).toHaveBeenCalledExactlyOnceWith(null,{accion:"consultar",contrato:"demo"});
});

it("recupera la cuota desde el aviso de pago firmado y verifica el detalle",async()=>{
  vi.mocked(proveedor).mockResolvedValueOnce({results:[cuota],paging:{total:1}});
  aprobar();
  expect((await POST(evento(true,"payment","44"))).status).toBe(200);
  expect(vi.mocked(proveedor).mock.calls.map(([ruta])=>ruta)).toEqual([
    "authorized_payments/search?payment_id=44&limit=2&offset=0",
    "authorized_payments/25","preapproval/demo","v1/payments/44"
  ]);
  expect(facturar).toHaveBeenCalledWith(null,{accion:"pago",precio:11900,contrato:"demo",pago:"44"});
});
it("ignora pagos sin cuota y descarta resultados ambiguos o de otra operación",async()=>{
  vi.mocked(proveedor).mockResolvedValueOnce({results:[]})
    .mockResolvedValueOnce({results:[cuota],paging:{total:2}})
    .mockResolvedValueOnce({results:[cuota]})
    .mockResolvedValueOnce({results:[cuota]}).mockResolvedValueOnce({...cuota,preapproval_id:"otro"});
  expect((await POST(evento(true,"payment","44"))).status).toBe(200);
  expect((await POST(evento(true,"payment","44"))).status).toBe(409);
  expect((await POST(evento(true,"payment","45"))).status).toBe(409);
  expect((await POST(evento(true,"payment","44"))).status).toBe(409);
  expect(facturar).not.toHaveBeenCalled();
});
it("el aviso de pago tampoco acredita si difiere el comprador",async()=>{
  vi.mocked(proveedor).mockResolvedValueOnce({results:[cuota]});
  aprobar(11900,789);
  expect((await POST(evento(true,"payment","44"))).status).toBe(409);
  expect(facturar).toHaveBeenCalledExactlyOnceWith(null,{accion:"consultar",contrato:"demo"});
});
