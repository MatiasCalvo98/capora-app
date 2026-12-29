import type { NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { crearClienteServidor } from "@/lib/supabase/server";
import { medirAlta } from "@/lib/meta/servidor";

/** Destino del enlace del email: canjea el código por una sesión y entra a la app. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const tipo = searchParams.get("type") as EmailOtpType | null;
  const supabase = await crearClienteServidor();

  const { error,data } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && tipo
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo })
      : { error: new Error("Falta el código"),data:null };

  if(!error && data?.user?.email_confirmed_at) medirAlta(data.user);

  // Una ubicación relativa conserva el host que recibió la cookie y el borrador.
  return new Response(null, {
    status: 303,
    headers: { Location: error ? "/ingresar?error=enlace" : "/", "Cache-Control": "private, no-store" },
  });
}
