import { afterEach,expect,it,vi } from "vitest";
import { enviar,eventoMeta,visitante } from "./eventos";

const cookies:Record<string,string>={
  "capora-meta":crypto.randomUUID(),_fbp:"fb.1.1700000000000.12345678",_fbc:"fb.1.1700000000000.click"
};
const cookie=(k:string)=>cookies[k];
const h=new Headers({"user-agent":"Prueba","x-vercel-forwarded-for":"192.0.2.1","referer":"https://example.invalid/?code=privado"});
const usuario={id:crypto.randomUUID(),email:"Persona@example.invalid"};
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();});

it("sin aceptación o con GPC/DNT no arma identificadores de Meta",()=>{
  expect(visitante(h,()=>undefined)).toBeNull();
  expect(visitante(h,()=>"no")).toBeNull();
  for(const cabecera of ["sec-gpc","dnt"]){
    const protegido=new Headers(h);
    protegido.set(cabecera,"1");
    expect(visitante(protegido,cookie,usuario)).toBeNull();
  }
});

it("filtra datos arbitrarios, normaliza y protege la identidad y conserva fbc/fbp",()=>{
  const datos=visitante(h,cookie,usuario)!.datos;
  expect(datos).toEqual({client_ip_address:"192.0.2.1",client_user_agent:"Prueba",
    em:[expect.stringMatching(/^[0-9a-f]{64}$/)],external_id:[expect.stringMatching(/^[0-9a-f]{64}$/)],
    fbc:cookies._fbc,fbp:cookies._fbp});
  expect(visitante(h,cookie,{...usuario,email:" persona@example.invalid "})!.datos).toEqual(datos);
  const visita=visitante(h,k=>k==="_fbc"?"invalido":cookie(k))!.datos;
  expect(visita.em).toBeUndefined();
  expect(visita.fbc).toBeUndefined();
  const v=eventoMeta({nombre:"ViewContent",contenido:"Planes"},"mismo-id",visita);
  expect(v).toMatchObject({event_id:"mismo-id",custom_data:{content_name:"Planes"}});
  expect(JSON.stringify(v)).not.toContain("privado");
});

it.each([11900,22000])("mide %i ARS solo en conversiones monetarias",precio=>{
  const datos=visitante(h,cookie,usuario)!.datos;
  for(const nombre of ["Subscribe","InitiateCheckout"] as const)
    expect(eventoMeta({nombre,precio},"id",datos).custom_data).toEqual({currency:"ARS",value:precio});
  for(const nombre of ["StartTrial","CompleteRegistration"] as const)
    expect(eventoMeta({nombre},"id",datos).custom_data).toBeUndefined();
});

it("solo envía en producción y mantiene la credencial fuera de la URL y el cuerpo",async()=>{
  const fetchSimulado=vi.fn().mockResolvedValue(new Response(JSON.stringify({events_received:1})));
  vi.stubGlobal("fetch",fetchSimulado);
  vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID","123456789");
  vi.stubEnv("META_CAPI_ACCESS_TOKEN","secreto-ficticio");
  vi.stubEnv("VERCEL_ENV","preview");
  const eventos=[eventoMeta({nombre:"CompleteRegistration"},"id",visitante(h,cookie,usuario)!.datos)];
  expect(await enviar(eventos)).toBe(false);
  expect(fetchSimulado).not.toHaveBeenCalled();
  vi.stubEnv("VERCEL_ENV","production");
  expect(await enviar(eventos)).toBe(true);
  const [url,opciones]=fetchSimulado.mock.calls[0];
  expect(url).toBe("https://graph.facebook.com/v27.0/123456789/events");
  expect(opciones.headers.Authorization).toBe("Bearer secreto-ficticio");
  expect(opciones.body).not.toMatch(/secreto|example.invalid/);
  vi.spyOn(console,"warn").mockImplementation(()=>{});
  fetchSimulado.mockRejectedValue(Error("timeout"));
  expect(await enviar(eventos)).toBe(false);
});
