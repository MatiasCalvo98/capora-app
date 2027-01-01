import { beforeEach, expect, it, vi } from "vitest";
import { permiteMedir, seccionDe, tiempo, zona } from "./presencia";
import { POST } from "@/app/(publico)/descubri/pulso/route";
import { GET } from "@/app/admin/vivo/route";

const { rpc, claims }=vi.hoisted(()=>({rpc:vi.fn(),claims:vi.fn()}));
vi.mock("@/lib/supabase/server",()=>({crearClienteServidor:async()=>({auth:{getClaims:claims},rpc})}));
vi.mock("@/lib/datos/atencion",()=>({servicioAtencion:()=>({rpc})}));

const sesion="00000000-0000-4000-8000-000000000001";
function peticion(extra:Record<string,string>={}){
  return new Request("http://localhost/",{headers:{"sec-fetch-site":"same-origin",
    "x-capora-seccion":"portada","x-capora-sesion":sesion,"x-capora-inactivo":"0",...extra}});
}

beforeEach(()=>{
  vi.clearAllMocks();
  claims.mockResolvedValue({data:null});
  rpc.mockReturnValue({abortSignal:async()=>({data:{conectados:3},error:null})});
});

it("omite rutas ajenas al taller e identificadores de registros",()=>{
  expect(seccionDe("/")).toBe("inicio");
  expect(seccionDe("/pedidos/123")).toBe("pedidos");
  for(const ruta of ["/admin","/t/marca","/auth","/constructor"])expect(seccionDe(ruta)).toBeNull();
  expect(tiempo("2027-01-01T00:01:00Z",Date.parse("2027-01-01T00:03:30Z"))).toBe("Hace 2 min");
});

it("redondea la ubicación por zona o la omite si faltan datos",()=>{
  const h=new Headers({"x-vercel-ip-latitude":"-34.68","x-vercel-ip-longitude":"-58.34"});
  expect(zona(h)).toEqual({});
  h.set("x-vercel-ip-country","AR");
  expect(zona(h)).toEqual({pais:"AR",lat:-34,lon:-58});
  h.set("x-vercel-ip-latitude","99.5");
  expect(zona(h)).toEqual({pais:"AR"});
});

it("respeta DNT y GPC y rechaza señales externas o incompletas antes de acceder a la base",async()=>{
  expect(permiteMedir({doNotTrack:"1"})).toBe(false);
  expect(permiteMedir({doNotTrack:null,globalPrivacyControl:true})).toBe(false);
  for(const k of ["dnt","sec-gpc"])expect((await POST(peticion({[k]:"1"}))).status).toBe(204);
  expect((await POST(peticion({"sec-fetch-site":"cross-site"}))).status).toBe(403);
  for(const k of ["x-capora-sesion","x-capora-seccion","x-capora-inactivo"]){
    expect((await POST(peticion({[k]:"otro"}))).status).toBe(400);
  }
  expect(claims).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();
});

it("toma la cuenta solo de la sesión y descarta etiquetas personales",async()=>{
  const req=peticion({"x-capora-seccion":"pedidos","x-capora-usuario":"otro","x-capora-taller":"otro",
    "x-capora-anuncio":"a@example.org","x-capora-origen":"meta","x-capora-campana":"5432112345"});
  expect((await POST(req)).status).toBe(401);
  expect(rpc).not.toHaveBeenCalled();
  claims.mockResolvedValue({data:{claims:{sub:"verificado"}}});
  expect((await POST(req)).status).toBe(204);
  expect(rpc).toHaveBeenCalledWith("pulso_capora",{d:{usuario:"verificado",sesion,seccion:"pedidos",
    inactivo:0,origen:"meta",campana:null,anuncio:null}});
});

it("limita el directorio, no cachea datos y no filtra errores SQL",async()=>{
  expect((await GET(peticion({"sec-fetch-site":"cross-site"}))).status).toBe(403);
  expect((await GET(peticion({"x-capora-usuarios":Array(11).fill(sesion).join(",")}))).status).toBe(400);
  expect(rpc).not.toHaveBeenCalled();
  const r=await GET(peticion());
  expect(r.headers.get("cache-control")).toContain("no-store");
  expect(await r.json()).toEqual({conectados:3});
  rpc.mockReturnValueOnce({abortSignal:async()=>({error:{code:"42501",message:"detalle privado"}})});
  const denegada=await GET(peticion({"x-capora-usuarios":sesion}));
  expect(denegada.status).toBe(403);
  expect(await denegada.text()).toBe("");
});
