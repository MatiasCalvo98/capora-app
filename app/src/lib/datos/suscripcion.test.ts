import {afterEach,expect,it,vi} from "vitest";
import {ofertaPublica} from "./suscripcion";

vi.mock("./sesion",()=>({sesion:vi.fn()}));
vi.mock("@/lib/supabase/env",()=>({supabaseUrl:"http://127.0.0.1:54321"}));
afterEach(()=>{vi.unstubAllEnvs()});

it.each([
  ["beta","cerrado",false],
  ["beta","privado",false],
  ["publica","publico",true],
  ["publica","cerrado",true],
  ["beta","publico",true],
] as const)("oferta %s con checkout %s en portada, registro y términos",(oferta,checkout,visible)=>{
  vi.stubEnv("CAPORA_COBROS","mercadopago");
  vi.stubEnv("CAPORA_OFERTA",oferta);
  vi.stubEnv("CAPORA_CHECKOUT",checkout);
  expect(ofertaPublica()).toBe(visible);
});

it("permite revisar la oferta en el simulador local con ventas cerradas",()=>{
  vi.stubEnv("CAPORA_COBROS","simulador");
  vi.stubEnv("CAPORA_CLAVE_PREVIEW","solo-qa");
  vi.stubEnv("CAPORA_OFERTA","beta");
  vi.stubEnv("CAPORA_CHECKOUT","cerrado");
  expect(ofertaPublica()).toBe(true);
});
