import {NextRequest} from "next/server";
import {afterEach, beforeEach, expect, it, vi} from "vitest";
import {POST} from "./route";

const sim=vi.hoisted(()=>({tareas:[] as Array<()=>Promise<unknown>>,revocar:vi.fn()}));
vi.mock("@/lib/meta/servidor",()=>({
  opcional:(tarea:()=>Promise<unknown>)=>sim.tareas.push(tarea),
  revocar:sim.revocar,
}));

const id=crypto.randomUUID();
const permiso=crypto.randomUUID();
const fbc="fb.1.1798563586210.ABC_123-Z";
const fbp="fb.1.1798563586310.987654321";
const cookie="capora-meta="+permiso+"; _fbc="+fbc+"; _fbp="+fbp;
const post=(accion:string,extra:Record<string,string>={})=>POST(new NextRequest("https://capora.example/descubri/meta",{
  method:"POST", headers:{
    "sec-fetch-site":"same-origin","user-agent":"prueba","x-capora-meta":accion,"x-capora-id":id,cookie,...extra
  },
}));

beforeEach(()=>{
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID","123456789");
  vi.stubEnv("META_CAPI_ACCESS_TOKEN","ficticio");
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json({events_received:1})));
});
afterEach(()=>{
  sim.tareas.length=0;
  vi.unstubAllGlobals();vi.unstubAllEnvs();vi.clearAllMocks();
});

it.each(["Planes","Calculadora"])("envía %s con el ID de Pixel y las dos cookies sin exponer el permiso",async contenido=>{
  expect((await post(contenido)).status).toBe(204);
  expect(sim.tareas).toHaveLength(1);
  await sim.tareas[0]();
  expect(fetch).toHaveBeenCalledTimes(1);
  const body=String(vi.mocked(fetch).mock.calls[0][1]?.body);
  expect(body).not.toContain(permiso);
  expect(JSON.parse(body).data).toMatchObject([{event_name:"ViewContent",event_id:id,
    user_data:{fbc,fbp},custom_data:{content_name:contenido}}]);
});

it("rechaza eventos privados y respeta las preferencias incluso con identificadores previos",async()=>{
  for(const accion of ["StartTrial","CompleteRegistration","Subscribe","InitiateCheckout"])
    expect((await post(accion)).status).toBe(400);
  expect((await post("Planes",{"sec-fetch-site":"cross-site"})).status).toBe(403);
  await post("Planes",{cookie:cookie.replace(permiso,"no")});
  await post("Planes",{"sec-gpc":"1"});
  await post("Planes",{dnt:"1"});
  expect(sim.tareas).toHaveLength(0);
  expect(fetch).not.toHaveBeenCalled();
});

it("al rechazar descarta el consentimiento asociado al pago",async()=>{
  const respuesta=await post("rechazar");
  expect(sim.revocar).toHaveBeenCalledWith(permiso);
  expect(respuesta.headers.get("set-cookie")).toContain("capora-meta=no;");
  expect(sim.tareas).toHaveLength(0);
});
