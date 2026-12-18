import { beforeEach, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { POST } from "./route";
import { facturar } from "@/lib/datos/suscripcion";
import { proveedor } from "@/lib/mercadopago";

vi.mock("@/lib/datos/suscripcion",()=>({habilitado:()=>true,facturar:vi.fn()}));
vi.mock("@/lib/mercadopago",async ()=>({...await vi.importActual<typeof import("@/lib/mercadopago")>("../../../lib/mercadopago"),proveedor:vi.fn()}));
const contrato={contrato:"demo",referencia:"abc",precio:11900,estado:"activo",cuotas:5};
const cuota={id:25,status:"processed",preapproval_id:"demo",transaction_amount:"11900.00",currency_id:"ARS",payment:{id:44,status:"approved"}};
function evento(firma=true){
  const ts=String(Math.floor(Date.now()/1000));
  const hash=createHmac("sha256","prueba").update("id:25;request-id:test;ts:"+ts+";").digest("hex");
  return new Request("https://capora.example/api/mercadopago?data.id=25&type=subscription_authorized_payment",{
    method:"POST",headers:{"x-signature":firma?"ts="+ts+",v1="+hash:"","x-request-id":"test"},
    body:JSON.stringify({precio:1,taller_id:"falso",status:"approved"}),
  });
}
beforeEach(ctx=>{
  vi.resetAllMocks();
  vi.stubEnv("MP_WEBHOOK_SECRET","prueba");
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
  vi.mocked(proveedor).mockResolvedValueOnce(cuota).mockResolvedValueOnce({id:"demo",status:"cancelled",external_reference:"abc"});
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
