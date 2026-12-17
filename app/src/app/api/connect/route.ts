import { z } from "zod";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

const cantidad = z.int().min(0).max(1000000).nullable();
const cuerpo = z.object({
  clave: z.string().regex(/^[a-f0-9]{64}$/),
  codigo: z
    .string()
    .regex(/^[a-f0-9]{32}$/)
    .nullable(),
  lote: z
    .array(
      z.object({
        trabajo: z.uuid().nullable(),
        estado: z.string().max(32),
        recibido: z.int().positive(),
        porcentaje: z.int().min(0).max(100).nullable(),
        capa: cantidad,
        capas: cantidad,
        minutos: cantidad,
        segundos: z.number().min(0).max(31536000),
        alerta: z.string().max(300).nullable(),
      }),
    )
    .max(30),
});
export async function POST(req: Request) {
  const fin = (status: number) => new Response(null, { status });
  if (!supabaseUrl || !supabaseAnonKey) return fin(503);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 64000
  )
    return fin(400);
  const parsed = cuerpo.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fin(400);
  const { clave, codigo, lote } = parsed.data;
  if (Boolean(codigo) === Boolean(lote.length)) return fin(400);
  const headers = new Headers({ "Content-Type": "application/json", apikey: supabaseAnonKey });
  if (supabaseAnonKey.startsWith("eyJ")) headers.set("Authorization", "Bearer " + supabaseAnonKey);
  for (const p_datos of codigo ? [null] : lote) {
    const r = await fetch(new URL("/rest/v1/rpc/telemetria", supabaseUrl), {
      method: "POST",
      headers,
      redirect: "error",
      cache: "no-store",
      body: JSON.stringify({ p_token: clave, p_codigo: codigo, p_datos }),
    });
    if (!r.ok) return fin(422);
    if ((await r.json()) !== true) return fin(403);
  }
  return fin(204);
}
