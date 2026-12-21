import { renderToReadableStream } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Page from "./page";
import { recursos } from "@/lib/suscripcion";

const titular="00000000-0000-4000-8000-000000000099";
const taller="00000000-0000-4000-8000-000000000001";
const mock=vi.hoisted(()=>({sesion:vi.fn(),plan:vi.fn()}));
vi.mock("@/lib/datos/leer",()=>({sesion:mock.sesion,leerCatalogo:async()=>({productos:[]})}));
vi.mock("@/lib/datos/suscripcion",()=>({habilitado:()=>true,esPreview:()=>false,leerPlan:mock.plan}));
vi.mock("./acciones",()=>({gestionar:vi.fn()}));
vi.mock("./esperar-pago",()=>({EsperarPago:()=>null}));

it("muestra el aviso de cobro real y el enlace solo al titular elegido, incluso al retomar",async ctx=>{
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("CAPORA_CHECKOUT","privado");
  vi.stubEnv("CAPORA_PILOTO_USUARIO_ID",titular);
  vi.stubEnv("CAPORA_PILOTO_TALLER_ID",taller);
  ctx.onTestFinished(()=>{vi.unstubAllEnvs()});
  const contadores=Object.fromEntries(Object.keys(recursos).map(k=>[k,10]));
  const mostrar=async(id:string,pendiente=false)=>{
    mock.sesion.mockResolvedValue({usuario:{id,email:"prueba@example.invalid",email_confirmed_at:"2026-01-01"},tallerId:taller});
    mock.plan.mockResolvedValue({precio:11900,estado:"prueba",duenio:true,pro:true,dias:14,primerPago:false,
      diasGarantia:7,renovacion:pendiente?"pendiente":null,uso:contadores,limites:contadores,horas:0,pendiente:0,cuotas:0});
    const html=await renderToReadableStream(Page({params:Promise.resolve({}),searchParams:Promise.resolve({})}));
    await html.allReady;
    return new Response(html).text();
  };
  const inicial=await mostrar(titular);
  expect(inicial).toContain("Piloto privado");
  expect(inicial).toContain("Ir a Mercado Pago");
  expect(inicial).not.toContain(titular);
  expect(await mostrar(titular,true)).toContain("Retomar el pago");
  expect(await mostrar(taller,true)).not.toMatch(/Piloto privado|Retomar el pago|Ir a Mercado Pago/);
  vi.stubEnv("CAPORA_CHECKOUT","cerrado");
  const cerrado=await mostrar(titular,true);
  expect(cerrado).not.toContain("Retomar el pago");
  expect(cerrado).toContain("Cancelar intento de pago");
});
