import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "./route";
import { consultarCuotas, facturar, tomarRevisiones } from "@/lib/datos/suscripcion";
import { proveedor } from "@/lib/mercadopago";
import { revisarLote } from "@/lib/datos/conciliar";
import { verificarPago } from "@/app/(app)/plan/acciones";
import { leerPlan } from "@/lib/datos/suscripcion";
import type { MiPlan } from "@/lib/suscripcion";

vi.mock("@/lib/datos/suscripcion",()=>({habilitado:()=>!!process.env.MP_VENDEDOR_ID,tomarRevisiones:vi.fn(),consultarCuotas:vi.fn(),facturar:vi.fn(),leerPlan:vi.fn()}));
vi.mock("@/lib/mercadopago",async importar=>({...await importar<object>(),proveedor:vi.fn()}));
vi.mock("@/lib/datos/leer",()=>({sesion:async()=>({tallerId:"taller"})}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));

const clave="solo-pruebas-locales";
const req=(token=clave)=>new Request("https://example.invalid/api/mercadopago/conciliar?contrato=otro",{
  headers:{authorization:"Bearer "+token}
});
const local={contrato:"demo",referencia:"ref",precio:11900 as const,pagos:[]};
const cuota={id:25,preapproval_id:"demo",status:"processed",payment:{id:44,status:"approved"},currency_id:"ARS",transaction_amount:11900};
const respuestas:Record<string,unknown>={
  "preapproval/demo":{id:"demo",external_reference:"ref",status:"authorized",collector_id:123,payer_id:456,application_id:9,
    auto_recurring:{currency_id:"ARS",frequency:1,frequency_type:"months",transaction_amount:11900}},
  "authorized_payments/search?preapproval_id=demo&limit=15&offset=0":{results:[cuota]},
  "authorized_payments/25":cuota,
  "v1/payments/44":{id:44,external_reference:"ref",collector_id:123,payer:{id:456},live_mode:true,status:"approved",
    transaction_amount:11900,currency_id:"ARS",transaction_amount_refunded:0}
};
beforeEach(ctx=>{
  vi.resetAllMocks();
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("CRON_SECRET",clave);vi.stubEnv("MP_VENDEDOR_ID","123");vi.stubEnv("MP_APLICACION_ID","9");
  ctx.onTestFinished(()=>{vi.unstubAllEnvs()});
  vi.mocked(tomarRevisiones).mockResolvedValue([local]);
  vi.mocked(consultarCuotas).mockResolvedValue([]);
  vi.mocked(proveedor).mockImplementation(async ruta=>{
    if(!Object.hasOwn(respuestas,ruta)) throw Error("Sin respuesta");
    return respuestas[ruta];
  });
  vi.mocked(facturar).mockResolvedValue({...local,estado:"activo",cuotas:1});
});

it("exige el secreto del cron y una cuenta configurada",async()=>{
  expect((await GET(req("x"))).status).toBe(401);
  expect((await GET(req("X"+clave.slice(1)))).status).toBe(401);
  vi.stubEnv("CRON_SECRET","");
  expect((await GET(req())).status).toBe(404);
  vi.stubEnv("CRON_SECRET",clave);vi.stubEnv("MP_VENDEDOR_ID","");
  expect((await GET(req())).status).toBe(404);
  expect(tomarRevisiones).not.toHaveBeenCalled();
  expect(consultarCuotas).not.toHaveBeenCalled();
});
it("concilia sin sesión ni webhook y no retorna identificadores",async()=>{
  const r=await GET(req());
  expect(await r.json()).toEqual({revisados:1,acreditados:1,pagosRevisados:0,reintegrados:0,revision:0,errores:0});
  expect(facturar).toHaveBeenCalledWith(null,{accion:"pago",pago:"44",precio:11900,contrato:"demo"});
  expect(vi.mocked(proveedor).mock.calls.every(([,metodo])=>!metodo)).toBe(true);
});
it("sin webhook detecta la devolución de una suscripción cancelada aunque otra consulta falle",async()=>{
  vi.mocked(tomarRevisiones).mockResolvedValue([]);
  vi.mocked(consultarCuotas).mockResolvedValue([
    {...local,pago:"45",reintegro:false},{...local,pago:"44",reintegro:false}
  ]);
  vi.mocked(proveedor).mockImplementation(async ruta=>{
    if(ruta==="v1/payments/44") return {...respuestas[ruta] as object,status:"refunded",transaction_amount_refunded:11900};
    if(ruta==="preapproval/demo") return {...respuestas[ruta] as object,status:"cancelled"};
    throw Error("sin conexión");
  });
  const respuesta=await GET(req());
  expect(respuesta.status).toBe(503);
  expect(await respuesta.json()).toEqual({revisados:0,acreditados:0,pagosRevisados:2,reintegrados:1,revision:0,errores:1});
  expect(consultarCuotas).toHaveBeenCalledExactlyOnceWith(null);
  expect(facturar).toHaveBeenCalledExactlyOnceWith(null,{accion:"reintegrar",contrato:"demo",pago:"44"});
  expect(vi.mocked(proveedor).mock.calls.every(([,metodo])=>!metodo)).toBe(true);
});
it("el cron avanza al lote siguiente y no descuenta una devolución parcial",async()=>{
  vi.mocked(tomarRevisiones).mockResolvedValue([]);
  vi.mocked(consultarCuotas).mockResolvedValueOnce(["1","2","3","4","5"].map(pago=>({...local,pago,reintegro:false})))
    .mockResolvedValueOnce([{...local,pago:"44",reintegro:false}]);
  vi.mocked(proveedor).mockImplementation(async ruta=>({
    ...respuestas["v1/payments/44"] as object,id:ruta.split("/").at(-1),transaction_amount_refunded:ruta.endsWith("/44")?500:0
  }));
  expect(await (await GET(req())).json()).toMatchObject({pagosRevisados:6,reintegrados:0,revision:1,errores:0});
  expect(facturar).not.toHaveBeenCalled();
});
it("ignora el duplicado que ya registró el webhook",async()=>{
  vi.mocked(facturar).mockResolvedValue({...local,estado:"activo",cuotas:1,repetido:true});
  expect((await revisarLote("taller")).repetido).toBe(1);
  expect(facturar).toHaveBeenCalledExactlyOnceWith("taller",{accion:"pago",contrato:"demo",precio:11900,pago:"44"});
});
it("una caída no impide revisar otros talleres",async()=>{
  vi.mocked(tomarRevisiones).mockResolvedValue([{...local,contrato:"sin-respuesta"},local]);
  const r=await GET(req());
  expect(r.status).toBe(503);
  expect(await r.json()).toMatchObject({revisados:2,acreditados:1,errores:1});
});
it("no acredita ante conflicto de identidades",async()=>{
  vi.stubEnv("MP_VENDEDOR_ID","321");
  expect(await (await GET(req())).json()).toMatchObject({revision:1,acreditados:0});
  expect(facturar).not.toHaveBeenCalled();
});
it("en QA rechaza live_mode true incluso si coincide el comprador",async()=>{
  vi.stubEnv("VERCEL_ENV",undefined);
  expect(await (await GET(req())).json()).toMatchObject({revision:1,acreditados:0});
  expect(facturar).not.toHaveBeenCalled();
});
it("Mi plan exige dueño y usa únicamente el taller de la sesión",async()=>{
  vi.mocked(leerPlan).mockResolvedValueOnce({duenio:false,renovacion:"pendiente"} as MiPlan)
    .mockResolvedValueOnce({duenio:true,renovacion:"pendiente"} as MiPlan);
  await verificarPago();
  expect(tomarRevisiones).not.toHaveBeenCalled();
  await verificarPago();
  expect(tomarRevisiones).toHaveBeenCalledExactlyOnceWith("taller");
  expect(facturar).toHaveBeenCalledWith("taller",{accion:"pago",contrato:"demo",precio:11900,pago:"44"});
});
it("recupera el cierre de la sexta cuota aunque se haya perdido la respuesta de la baja",async()=>{
  vi.mocked(tomarRevisiones).mockResolvedValue([{...local,pagos:["1","2","3","4","5","6"]}]);
  vi.mocked(proveedor).mockResolvedValueOnce({id:"demo",external_reference:"ref",status:"cancelled"});
  expect((await revisarLote(null)).cerrado).toBe(1);
  expect(proveedor).toHaveBeenCalledExactlyOnceWith("preapproval/demo");
  expect(facturar).toHaveBeenCalledExactlyOnceWith(null,{accion:"cancelar",contrato:"demo"});
});
