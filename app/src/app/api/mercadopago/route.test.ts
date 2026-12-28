import { beforeEach, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { POST } from "./route";
import { facturar, consultarCuotas } from "@/lib/datos/suscripcion";
import { proveedor } from "@/lib/mercadopago";

vi.mock("@/lib/datos/suscripcion",()=>({habilitado:()=>true,facturar:vi.fn(),consultarCuotas:vi.fn()}));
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
  vi.mocked(consultarCuotas).mockResolvedValue([]);
});
it("descarta una firma inválida antes de consultar al proveedor",async()=>{
  expect((await POST(evento(false))).status).toBe(401);
  expect(proveedor).not.toHaveBeenCalled();
  expect(facturar).not.toHaveBeenCalled();
  expect(consultarCuotas).not.toHaveBeenCalled();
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
it("un pago rechazado no acredita Pro",async()=>{
  vi.mocked(proveedor).mockResolvedValueOnce({...cuota,payment:{id:44,status:"rejected"}});
  expect((await POST(evento())).status).toBe(200);
  expect(facturar).toHaveBeenCalledTimes(1);
});
const registrada={contrato:"demo",referencia:"abc",pago:"44",precio:11900 as const,reintegro:false};
const devuelto={id:44,external_reference:"abc",collector_id:123,application_id:9,payer:{id:456},live_mode:true,
  status:"refunded",transaction_amount:11900,currency_id:"ARS",transaction_amount_refunded:11900};
const cancelado={id:"demo",external_reference:"abc",status:"cancelled",collector_id:123,payer_id:456,application_id:9,
  auto_recurring:{currency_id:"ARS",frequency:1,frequency_type:"months",transaction_amount:11900}};
it.each(["refunded","charged_back"])("procesa %s confirmado sin cancelar una renovación activa",async status=>{
  vi.mocked(consultarCuotas).mockResolvedValue([registrada]);
  vi.mocked(proveedor).mockResolvedValueOnce({...cuota,payment:{id:44,status}})
    .mockResolvedValueOnce({...devuelto,status,transaction_amount_refunded:status==="refunded"?11900:0})
    .mockResolvedValueOnce({...cancelado,status:"authorized"});
  expect((await POST(evento())).status).toBe(200);
  expect(facturar).toHaveBeenCalledExactlyOnceWith(null,{accion:"reintegrar",contrato:"demo",pago:"44"});
});
it("pide reintento si el pago todavía no refleja la devolución avisada por la cuota",async()=>{
  vi.mocked(consultarCuotas).mockResolvedValue([registrada]);
  vi.mocked(proveedor).mockResolvedValueOnce({...cuota,payment:{id:44,status:"refunded"}})
    .mockResolvedValueOnce({...devuelto,status:"approved",transaction_amount_refunded:0});
  expect((await POST(evento())).status).toBe(409);
  expect(facturar).not.toHaveBeenCalled();
});
it("no cruza el pago registrado con un aviso de cuota de otro contrato",async()=>{
  vi.mocked(consultarCuotas).mockResolvedValue([registrada]);
  vi.mocked(proveedor).mockResolvedValueOnce({...cuota,preapproval_id:"ajeno"});
  expect((await POST(evento())).status).toBe(409);
  expect(proveedor).toHaveBeenCalledTimes(1);
  expect(facturar).not.toHaveBeenCalled();
});
it("descarta un aviso repetido sin descontar el mes ni consultar de nuevo al proveedor",async()=>{
  vi.mocked(consultarCuotas).mockResolvedValue([{...registrada,reintegro:true}]);
  expect((await POST(evento(true,"payment","44"))).status).toBe(200);
  expect(proveedor).not.toHaveBeenCalled();
  expect(facturar).not.toHaveBeenCalled();
});
it.each([{id:123},{collector_id:7},{payer:{id:88}},{application_id:7},{external_reference:"otro"},
  {live_mode:false},{metadata:{preapproval_id:"otro"}},{currency_id:"USD"},{transaction_amount:99},
  {transaction_amount_refunded:1},{transaction_amount_refunded:0},{status:"approved"}])(
  "no descuenta una devolución incompatible %j",async cambio=>{
    vi.mocked(consultarCuotas).mockResolvedValue([registrada]);
    vi.mocked(proveedor).mockResolvedValueOnce({...devuelto,...cambio}).mockResolvedValueOnce(cancelado);
    expect((await POST(evento(true,"payment","44"))).status).toBe(409);
    expect(facturar).not.toHaveBeenCalled();
  });
it("valida el contrato aun si la cuota ya informa la devolución",async()=>{
  vi.mocked(consultarCuotas).mockResolvedValue([registrada]);
  vi.mocked(proveedor).mockResolvedValueOnce({...cuota,payment:{id:44,status:"refunded"}})
    .mockResolvedValueOnce(devuelto).mockResolvedValueOnce({...cancelado,external_reference:"otro"});
  expect((await POST(evento())).status).toBe(409);
  expect(facturar).not.toHaveBeenCalled();
});
it.each(["payment","subscription_authorized_payment"])("sincroniza %s tras la baja aunque la cuota aún diga approved",async tipo=>{
  vi.mocked(consultarCuotas).mockResolvedValue([registrada]);
  vi.mocked(proveedor).mockImplementation(async ruta=>({
    "authorized_payments/25":cuota,"v1/payments/44":devuelto,"preapproval/demo":cancelado
  })[ruta]);
  expect((await POST(evento(true,tipo,tipo==="payment"?"44":"25"))).status).toBe(200);
  expect(consultarCuotas).toHaveBeenCalledWith("44");
  expect(facturar).toHaveBeenCalledExactlyOnceWith(null,{accion:"reintegrar",contrato:"demo",pago:"44"});
  expect(proveedor).not.toHaveBeenCalledWith(expect.stringContaining("search"));
});
it.each([15900,22000])("la sexta cuota regular de %i no corta la renovación",async precio=>{
  aprobar(precio);
  vi.mocked(facturar).mockResolvedValue({...contrato,precio,cuotas:6});
  expect((await POST(evento())).status).toBe(200);
  expect(proveedor).toHaveBeenCalledTimes(3);
  expect(facturar).toHaveBeenCalledWith(null,{accion:"pago",contrato:"demo",pago:"44",precio});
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
