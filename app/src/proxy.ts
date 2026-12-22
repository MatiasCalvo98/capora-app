import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

/** Rutas que se ven sin iniciar sesión. */
const PUBLICAS = ["/ayuda", "/ingresar", "/auth", "/descubri", "/cotizar", "/t", "/api/tienda"];

/**
 * Refresca la sesión de Supabase en cada pedido y manda a /ingresar a quien no inició sesión.
 * Sin Supabase configurado no hace nada: la app corre con datos de ejemplo.
 */
export async function proxy(request: NextRequest) {
  // La tarea programada verifica su propio secreto y no usa cookies de usuario.
  if(["/api/mercadopago/conciliar","/api/avisos"].includes(request.nextUrl.pathname)) return NextResponse.next();
  let response = NextResponse.next({ request });
  if (!supabaseUrl || !supabaseAnonKey) return response;

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getClaims valida el token y lo renueva si venció; no hay que poner código entre createServerClient y esta línea.
  const { data } = await supabase.auth.getClaims();
  const conSesion = Boolean(data?.claims?.sub);
  const ruta = request.nextUrl.pathname;
  const esPublica = ruta === "/api/connect" || ruta === "/api/mercadopago" || PUBLICAS.some((p) => ruta === p || ruta.startsWith(`${p}/`));

  const redirigir = (destino: string) => {
    const url = request.nextUrl.clone();
    url.pathname = destino;
    url.search = "";
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!conSesion && ruta === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/descubri";
    const landing = NextResponse.rewrite(url);
    response.cookies.getAll().forEach((c) => landing.cookies.set(c));
    return landing;
  }
  if (!conSesion && !esPublica) return redirigir("/ingresar");
  if (conSesion && ruta === "/ingresar") return redirigir(request.nextUrl.searchParams.get("plan")==="pro"?"/plan":"/");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
