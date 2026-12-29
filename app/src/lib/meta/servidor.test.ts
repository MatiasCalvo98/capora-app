import {afterEach,beforeEach,expect,it,vi} from "vitest";
import { medirAlta,medirInicio,medirSuscripciones } from "./servidor";
import { huella } from "./eventos";

const sim=vi.hoisted(()=>({
  servicio:vi.fn(),peticion:vi.fn(),cookie:vi.fn(),tareas:[] as Array<()=>Promise<unknown>>,
}));
vi.mock("next/server",()=>({after:(fn:()=>Promise<unknown>)=>sim.tareas.push(fn)}));
vi.mock("next/headers",()=>({
  cookies:async()=>({get:sim.cookie}),headers:async()=>new Headers({"user-agent":"QA","x-vercel-forwarded-for":"192.0.2.15"}),
}));
vi.mock("@/lib/supabase/env",()=>({supabaseUrl:"https://local.invalid"}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>({
  rpc:(_nombre:string,params:unknown)=>({abortSignal:()=>sim.servicio(params)})
})}));

const usuario={id:crypto.randomUUID(),email:"alta@example.invalid"};
const referencia=crypto.randomUUID();
const permiso=crypto.randomUUID();
const ejecutar=()=>Promise.all(sim.tareas.splice(0).map(fn=>fn()));
const recibido=()=>JSON.parse(sim.peticion.mock.calls[0][1].body).data;

beforeEach(()=>{
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("CAPORA_SERVICE_KEY","prueba");
  vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID","12345678");
  vi.stubEnv("META_CAPI_ACCESS_TOKEN","prueba");
  vi.stubGlobal("fetch",sim.peticion);
  const jar:Record<string,string>={"capora-meta":permiso,_fbc:"fb.1.1700000000000.abc",_fbp:"fb.1.1700000000000.123"};
  sim.cookie.mockImplementation(k=>({value:jar[k]}));
  sim.peticion.mockResolvedValue(new Response(JSON.stringify({events_received:1})));
});
afterEach(()=>{
  sim.tareas.length=0;
  vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();vi.resetAllMocks();
});

it("distingue un alta con prueba del siguiente acceso por el mismo enlace",async()=>{
  sim.servicio.mockResolvedValueOnce({data:{prueba:true}}).mockResolvedValueOnce({data:null});
  sim.peticion.mockResolvedValue(new Response(JSON.stringify({events_received:2})));
  medirAlta(usuario);
  await ejecutar();
  medirAlta(usuario);
  await ejecutar();
  expect(sim.peticion).toHaveBeenCalledTimes(1);
  expect(recibido()).toMatchObject([{event_name:"CompleteRegistration"},{event_name:"StartTrial"}]);
});

it("sin consentimiento no registra el alta y descarta un intento de pago previo",async()=>{
  sim.cookie.mockReturnValue(undefined);
  sim.servicio.mockResolvedValue({data:null});
  medirAlta(usuario);
  await medirInicio(usuario,referencia,11900);
  await ejecutar();
  expect(sim.servicio.mock.calls).toEqual([[{accion:"inicio",d:{usuario:usuario.id,referencia}}]]);
  expect(sim.peticion).not.toHaveBeenCalled();
});

it("mantiene el contexto del navegador al acreditar desde un webhook",async()=>{
  sim.servicio.mockResolvedValueOnce({data:true});
  await medirInicio(usuario,referencia,11900);
  await ejecutar();
  expect(recibido()[0]).toMatchObject({event_name:"InitiateCheckout",custom_data:{value:11900,currency:"ARS"}});
  const {datos}=sim.servicio.mock.calls[0][0].d;
  expect(datos.em).toEqual([huella(usuario.email)]);
  expect(datos).toMatchObject({client_ip_address:"192.0.2.15",fbc:"fb.1.1700000000000.abc",fbp:"fb.1.1700000000000.123"});
  sim.cookie.mockClear();
  sim.peticion.mockClear().mockResolvedValue(new Response(JSON.stringify({events_received:1})));
  sim.servicio.mockResolvedValueOnce({data:[{datos,referencia,precio:11900,fecha:1750000000}]}).mockResolvedValueOnce({data:null});
  medirSuscripciones(referencia);
  await ejecutar();
  expect(sim.cookie).not.toHaveBeenCalled();
  expect(recibido()[0]).toMatchObject({event_name:"Subscribe",event_time:1750000000,user_data:datos,custom_data:{value:11900,currency:"ARS"}});
  expect(sim.servicio).toHaveBeenLastCalledWith({accion:"enviado",d:{referencia}});
});

it("una falla de Meta conserva la suscripción pendiente para el cron",async()=>{
  vi.spyOn(console,"warn").mockImplementation(()=>{});
  sim.servicio.mockResolvedValueOnce({data:[{datos:{client_user_agent:"QA"},referencia,precio:22000,fecha:1750000000}]});
  sim.peticion.mockRejectedValue(Error("timeout"));
  medirSuscripciones();
  await ejecutar();
  expect(sim.servicio).toHaveBeenCalledTimes(1);
  expect(sim.peticion).toHaveBeenCalledTimes(1);
});
