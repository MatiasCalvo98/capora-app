import { createBrowserClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "./env";

/** Cliente para componentes de cliente ("use client"). */
export function crearClienteNavegador() {
  if (!supabaseUrl || !supabaseAnonKey) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local");
  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
