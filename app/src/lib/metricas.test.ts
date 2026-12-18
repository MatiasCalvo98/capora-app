import { expect, test, vi } from "vitest";
import { POST } from "../app/(publico)/descubri/metricas/route";

const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/supabase/server",()=>({crearClienteServidor:async()=>({rpc})}));

test("la medición valida origen, sesión y categorías y descarta datos privados",async()=>{
  const sesion=crypto.randomUUID();
  const enviar=(tipo:string,extra:Record<string,string>={})=>POST(new Request("https://example.test/descubri/metricas",{
    method:"POST",headers:{"x-capora-evento":tipo,"sec-fetch-site":"same-origin","x-capora-sesion":sesion,
    "x-capora-origen":"meta","x-capora-campana":"ejemplo@correo.test","x-capora-medio":"1144444444","x-capora-anuncio":"pieza_a",...extra},
    body:"datos descartados",
  }));
  expect((await enviar("visita",{"sec-fetch-site":"cross-site"})).status).toBe(400);
  expect((await enviar("pago")).status).toBe(400);
  expect((await enviar("actividad",{"x-capora-sesion":"dato privado"})).status).toBe(400);
  await enviar("visita",{dnt:"1"});
  await enviar("visita",{"sec-gpc":"1"});
  expect(rpc).not.toHaveBeenCalled();
  for(const tipo of ["visita","cotizacion","continuar","actividad","calculadora"]){
    expect((await enviar(tipo)).status).toBe(204);
    expect(rpc).toHaveBeenLastCalledWith("medir_capora",{d:{tipo,sesion,origen:"meta",medio:null,campana:null,anuncio:"pieza_a"}});
  }
  rpc.mockRejectedValueOnce(new Error("Sin conexión"));
  expect((await enviar("actividad")).status).toBe(204);
});

test("corta una ráfaga antes de consultar la base y libera la ventana siguiente",async()=>{
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-11-04T00:00:00Z"));
    rpc.mockClear();
    const sesion=crypto.randomUUID();
    const enviar=()=>POST(new Request("https://example.test/descubri/metricas",{
      method:"POST",headers:{"sec-fetch-site":"same-origin","x-capora-sesion":sesion,"x-capora-evento":"visita"},
    }));
    for(let i=0;i<30;i++) expect((await enviar()).status).toBe(204);
    expect((await enviar()).status).toBe(429);
    expect(rpc).toHaveBeenCalledTimes(30);
    vi.advanceTimersByTime(60000);
    expect((await enviar()).status).toBe(204);
  } finally { vi.useRealTimers(); }
});
