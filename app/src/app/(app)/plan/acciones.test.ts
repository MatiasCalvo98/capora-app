import { beforeEach, expect, it, vi } from "vitest";
import { gestionar } from "./acciones";
import { mensualidad, SolicitudRechazada } from "@/lib/mercadopago";

const mock=vi.hoisted(()=>({facturar:vi.fn(),proveedor:vi.fn(),plan:vi.fn()}));
vi.mock("next/navigation",()=>({redirect:(destino:string)=>{throw Error(destino)}}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
vi.mock("@/lib/datos/leer",()=>({sesion:async()=>({usuario:{email:"qa@example.invalid"},tallerId:"taller"})}));
vi.mock("@/lib/datos/suscripcion",()=>({habilitado:()=>true,esPreview:()=>false,leerPlan:mock.plan,facturar:mock.facturar}));
vi.mock("@/lib/mercadopago",async()=>({...await vi.importActual<typeof import("@/lib/mercadopago")>("../../../lib/mercadopago"),proveedor:mock.proveedor}));

const enlace="https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=demo";
const vigente={precio:11900,estado:"pendiente",referencia:"ref",contrato:"demo"};
const respuesta={id:"demo",status:"pending",init_point:enlace,external_reference:"ref",auto_recurring:mensualidad(11900)};
const enviar=(precio=11900,accion="pro")=>{
  const datos=new FormData();
  datos.set("accion",accion);
  datos.set("precio",String(precio));
  return gestionar(datos);
};

beforeEach(ctx=>{
  vi.resetAllMocks();
  vi.stubEnv("CAPORA_SITIO","https://example.invalid");
  ctx.onTestFinished(()=>{vi.unstubAllEnvs()});
  mock.plan.mockResolvedValue({precio:11900,duenio:true});
  mock.facturar.mockResolvedValue({});
});

it("rechaza importes alterados y miembros sin permiso antes de reservar",async()=>{
  await expect(enviar(1)).rejects.toThrow("/plan?aviso=error");
  mock.plan.mockResolvedValue({precio:11900,duenio:false});
  await expect(enviar()).rejects.toThrow("/plan?aviso=error");
  expect(mock.facturar).not.toHaveBeenCalled();
  expect(mock.proveedor).not.toHaveBeenCalled();
});
it("solo redirige después de guardar el identificador, sin acreditar el retorno",async()=>{
  mock.proveedor.mockImplementation(async(_ruta,_metodo,datos)=>({...respuesta,external_reference:datos.external_reference}));
  await expect(enviar()).rejects.toThrow(enlace);
  const referencia=mock.facturar.mock.calls[1][1].referencia;
  expect(mock.proveedor).toHaveBeenCalledWith("preapproval","POST",expect.objectContaining({
    external_reference:referencia,status:"pending",auto_recurring:mensualidad(11900),
  }),referencia);
  expect(mock.facturar.mock.calls.map(c=>c[1])).toEqual([{accion:"actual"},
    {accion:"reservar",precio:11900,referencia},{accion:"asociar",referencia,contrato:"demo"}]);
});
it("retoma una respuesta perdida con la misma clave y luego reutiliza el contrato asociado",async()=>{
  mock.proveedor.mockRejectedValueOnce(Error("timeout")).mockResolvedValue(respuesta);
  mock.facturar.mockResolvedValue({...vigente,contrato:null});
  await expect(enviar()).rejects.toThrow("/plan?aviso=error");
  expect(mock.facturar).toHaveBeenCalledTimes(1);
  await expect(enviar()).rejects.toThrow(enlace);
  for(const llamada of mock.proveedor.mock.calls)expect(llamada[3]).toBe("ref");
  mock.facturar.mockResolvedValue(vigente);
  await expect(enviar()).rejects.toThrow(enlace);
  expect(mock.proveedor).toHaveBeenLastCalledWith("preapproval/demo");
});
it("libera el cupo ante un rechazo definitivo y valida la referencia al cancelar",async()=>{
  mock.proveedor.mockRejectedValueOnce(new SolicitudRechazada());
  await expect(enviar()).rejects.toThrow("/plan?aviso=error");
  expect(mock.facturar).toHaveBeenLastCalledWith("taller",{accion:"abandonar",referencia:expect.any(String)});
  mock.facturar.mockResolvedValue(vigente);
  mock.proveedor.mockResolvedValueOnce({...respuesta,status:"cancelled",external_reference:"ajeno"});
  await expect(enviar(11900,"cancelar")).rejects.toThrow("/plan?aviso=error");
  expect(mock.facturar).toHaveBeenLastCalledWith("taller",{accion:"actual"});
});
