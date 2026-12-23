import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {GET} from "./route";

const mock=vi.hoisted(()=>({rpc:vi.fn(),enviar:vi.fn()}));
vi.mock("@/lib/datos/atencion",()=>({servicioAtencion:()=>({rpc:mock.rpc})}));
vi.mock("@/lib/avisos-prueba",()=>({entregarAvisos:mock.enviar}));
const secreto="solo-para-prueba-local";
const peticion=(clave:string)=>new Request("http://localhost/api/avisos",{headers:{Authorization:"Bearer "+clave}});
beforeEach(()=>{
  vi.resetAllMocks();
  for(const [k,v] of Object.entries({CAPORA_AVISOS:"activos",VERCEL_ENV:"production",CRON_SECRET:secreto,
    CAPORA_SITIO:"https://capora.example",CAPORA_REMITENTE:"qa@capora.example",RESEND_API_KEY:"local"}))vi.stubEnv(k,v);
});
afterEach(()=>{vi.unstubAllEnvs()});
it("solo entrega en producción, con la tarea activa y autenticada",async()=>{
  expect((await GET(peticion("incorrecta"))).status).toBe(401);
  vi.stubEnv("VERCEL_ENV","preview");
  expect((await GET(peticion(secreto))).status).toBe(404);
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("CAPORA_AVISOS","desactivados");
  expect((await GET(peticion(secreto))).status).toBe(404);
  expect(mock.rpc).not.toHaveBeenCalled();
  expect(mock.enviar).not.toHaveBeenCalled();
});
it("reporta errores sin revelar destinatarios ni mezclar el cron de pagos",async()=>{
  mock.rpc.mockResolvedValue({data:[{email:"qa@example.test"}]});
  mock.enviar.mockResolvedValue({enviados:0,errores:1});
  const respuesta=await GET(peticion(secreto));
  expect(respuesta.status).toBe(503);
  expect(await respuesta.json()).toEqual({enviados:0,errores:1});
  expect(mock.rpc).toHaveBeenCalledExactlyOnceWith("correos_plan",{confirmar:null});
});
