import { beforeEach, expect, it, vi } from "vitest";
import { gestionar } from "./acciones";
import { mensualidad, SolicitudRechazada } from "@/lib/mercadopago";

const mock=vi.hoisted(()=>({facturar:vi.fn(),proveedor:vi.fn(),plan:vi.fn(),sesion:vi.fn()}));
const taller="00000000-0000-4000-8000-000000000001";
const usuario={id:"00000000-0000-4000-8000-000000000099",email:"qa@example.invalid",email_confirmed_at:"2026-01-01"};
vi.mock("next/navigation",()=>({redirect:(destino:string)=>{throw Error(destino)}}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
vi.mock("@/lib/datos/leer",()=>({sesion:mock.sesion}));
vi.mock("@/lib/datos/suscripcion",()=>({habilitado:()=>true,esPreview:()=>false,leerPlan:mock.plan,facturar:mock.facturar}));
vi.mock("@/lib/mercadopago",async()=>({...await vi.importActual<typeof import("@/lib/mercadopago")>("../../../lib/mercadopago"),proveedor:mock.proveedor}));

const enlace="https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=demo";
const vigente={precio:11900,estado:"pendiente",referencia:"ref",contrato:"demo"};
const respuesta={id:"demo",status:"pending",collector_id:123,application_id:456,init_point:enlace,external_reference:"ref",auto_recurring:mensualidad(11900)};
const enviar=(precio=11900,accion="pro")=>{
  const datos=new FormData();
  datos.set("accion",accion);
  datos.set("precio",String(precio));
  return gestionar(datos);
};

beforeEach(ctx=>{
  vi.resetAllMocks();
  vi.stubEnv("CAPORA_SITIO","https://example.invalid");
  vi.stubEnv("CAPORA_CHECKOUT","privado");
  vi.stubEnv("CAPORA_PILOTO_TALLER_ID",taller);
  vi.stubEnv("CAPORA_PILOTO_USUARIO_ID",usuario.id);
  vi.stubEnv("MP_VENDEDOR_ID","123");
  vi.stubEnv("MP_APLICACION_ID","456");
  vi.stubEnv("VERCEL_ENV","production");
  mock.sesion.mockResolvedValue({usuario,tallerId:taller});
  ctx.onTestFinished(()=>{vi.unstubAllEnvs()});
  mock.plan.mockResolvedValue({precio:11900,duenio:true,estado:"prueba",renovacion:null,primerPago:false});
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
  expect(mock.facturar).toHaveBeenLastCalledWith(taller,{accion:"abandonar",referencia:expect.any(String)});
  mock.facturar.mockResolvedValue(vigente);
  mock.proveedor.mockResolvedValueOnce({...respuesta,status:"cancelled",external_reference:"ajeno"});
  await expect(enviar(11900,"cancelar")).rejects.toThrow("/plan?aviso=error");
  expect(mock.facturar).toHaveBeenLastCalledWith(taller,{accion:"actual"});
});

it.each([["CAPORA_CHECKOUT",""],["CAPORA_CHECKOUT","otro"],["CAPORA_PILOTO_USUARIO_ID",""],
  ["CAPORA_PILOTO_TALLER_ID","*"],["VERCEL_ENV","preview"],["VERCEL_ENV","development"],
  ["VERCEL_ENV",""]])("cierra el piloto si %s vale %s",async(k,v)=>{
  vi.stubEnv(k,v);
  await expect(enviar()).rejects.toThrow("/plan?aviso=error");
  expect(mock.facturar).not.toHaveBeenCalled();
  expect(mock.proveedor).not.toHaveBeenCalled();
});
it("impide retomar un pago con el mismo correo, otro taller o una identidad sin confirmar",async()=>{
  mock.facturar.mockResolvedValue(vigente);
  mock.proveedor.mockResolvedValue(respuesta);
  mock.plan.mockResolvedValue({precio:11900,duenio:true,estado:"prueba",renovacion:"pendiente",primerPago:false});
  for(const sesion of [{usuario:{...usuario,id:taller},tallerId:taller},{usuario,tallerId:usuario.id},
    {usuario:{...usuario,email_confirmed_at:null},tallerId:taller}]){
    mock.sesion.mockResolvedValue(sesion);
    const datos=new FormData();
    for(const [k,v] of Object.entries({accion:"pro",precio:"11900",tallerId:taller,usuario:usuario.id}))datos.set(k,v);
    await expect(gestionar(datos)).rejects.toThrow("/plan?aviso=error");
  }
  expect(mock.facturar).not.toHaveBeenCalled();
  expect(mock.proveedor).not.toHaveBeenCalled();
});
it("solo permite una primera suscripción fundadora del piloto",async()=>{
  for(const cambio of [{precio:15900},{primerPago:true},{estado:"beta"},{renovacion:"activo"},{renovacion:"pausado"},{duenio:false}]){
    const plan={precio:11900,duenio:true,estado:"prueba",renovacion:null,primerPago:false,...cambio};
    mock.plan.mockResolvedValue(plan);
    await expect(enviar(plan.precio)).rejects.toThrow("/plan?aviso=error");
  }
  expect(mock.facturar).not.toHaveBeenCalled();
});
it("bloquea enlaces de otra cuenta o de pruebas antes de redirigir",async()=>{
  mock.facturar.mockResolvedValue(vigente);
  for(const cambio of [{collector_id:456},{application_id:789},{live_mode:false},
    {init_point:enlace.replace("www.","sandbox.")}]){
    mock.proveedor.mockResolvedValue({...respuesta,...cambio});
    await expect(enviar()).rejects.toThrow("/plan?aviso=error");
  }
});
it("al cerrar el piloto el titular conserva la baja",async()=>{
  vi.stubEnv("CAPORA_CHECKOUT","cerrado");
  mock.facturar.mockResolvedValue({...vigente,estado:"activo"});
  mock.proveedor.mockResolvedValue({...respuesta,status:"cancelled"});
  await expect(enviar(11900,"cancelar")).rejects.toThrow("/plan?aviso=cancelar");
  expect(mock.facturar).toHaveBeenLastCalledWith(taller,{accion:"cancelar",contrato:"demo"});
});

it.each([[11900,false,null],[22000,false,null],[22000,true,"cancelado"],[11900,false,"pendiente"]])("abre el checkout general con precio %i y pago previo %s",async(precio,primerPago,renovacion)=>{
  vi.stubEnv("CAPORA_CHECKOUT","publico");
  vi.stubEnv("CAPORA_PILOTO_USUARIO_ID","");
  mock.plan.mockResolvedValue({duenio:true,estado:"maker",renovacion,precio,primerPago});
  mock.proveedor.mockImplementation(async(_ruta,_metodo,datos)=>({...respuesta,auto_recurring:mensualidad(Number(precio)),external_reference:datos.external_reference}));
  await expect(enviar(Number(precio))).rejects.toThrow(enlace);
});
it("protege las cortesías, la identidad, el importe y los entornos en la apertura",async()=>{
  vi.stubEnv("CAPORA_CHECKOUT","publico");
  mock.plan.mockResolvedValue({duenio:true,estado:"maker",precio:22000,primerPago:true,renovacion:null});
  await expect(enviar(15900)).rejects.toThrow("/plan?aviso=error");
  for(const cambio of [{precio:15900},{estado:"cortesia"},{estado:"cancelado"},{renovacion:"activo"},{renovacion:"pausado"},{primerPago:true},{precio:1},{duenio:false}]){
    const plan={duenio:true,estado:"prueba",precio:11900,primerPago:false,renovacion:null,...cambio};
    mock.plan.mockResolvedValue(plan);
    await expect(enviar(plan.precio)).rejects.toThrow("/plan?aviso=error");
  }
  mock.plan.mockResolvedValue({duenio:true,estado:"maker",precio:11900,primerPago:false,renovacion:null});
  mock.sesion.mockResolvedValueOnce({usuario:{...usuario,email_confirmed_at:null},tallerId:taller});
  await expect(enviar()).rejects.toThrow("/plan?aviso=error");
  vi.stubEnv("VERCEL_ENV","preview");
  await expect(enviar()).rejects.toThrow("/plan?aviso=error");
  expect(mock.facturar).not.toHaveBeenCalled();
});
