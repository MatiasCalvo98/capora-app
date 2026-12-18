import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseAnonKey, supabaseUrl } from "./env";

/** Cliente para Server Components, Server Actions y Route Handlers. */
export async function crearClienteServidor() {
  if (!supabaseUrl || !supabaseAnonKey) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local");
  const almacen = await cookies();
  return createServerClient(supabaseUrl, supabaseAnonKey, {
    // El relay de desarrollo usa una clave ficticia. PostgREST local reconoce
    // al visitante por la ausencia de JWT, y valida sin cambios las sesiones reales.
    ...(supabaseAnonKey === "local" && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(supabaseUrl) ? {
      global: {
        fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
          const headers = new Headers(init?.headers);
          if (headers.get("authorization") === "Bearer local") headers.delete("authorization");
          return fetch(input, { ...init, headers });
        },
      },
    } : {}),
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => almacen.set(name, value, options));
        } catch {
          // Desde un Server Component no se pueden escribir cookies: el proxy refresca la sesión.
        }
      },
    },
  });
}
