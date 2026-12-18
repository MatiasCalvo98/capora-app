import { crearClienteServidor } from "@/lib/supabase/server";
import { z } from "zod";

export async function GET(_: Request, ctx: RouteContext<"/api/tienda/[id]">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 404 });
  const db = await crearClienteServidor();
  const { data, error } = await db.rpc("tienda_foto", { clave: id });
  if (error || !data) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(data, "base64")), {
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
