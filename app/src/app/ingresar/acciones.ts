"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/server";

export type EstadoIngreso =
  | { estado: "inicial" }
  | { estado: "enviado"; email: string }
  | { estado: "error"; mensaje: string; email?: string };

const esquema = z.object({ email: z.email("Revisá el email: no parece válido.") });

export async function enviarEnlace(_previo: EstadoIngreso, datos: FormData): Promise<EstadoIngreso> {
  const email = String(datos.get("email") ?? "").trim();
  const validado = esquema.safeParse({ email });
  if (!validado.success) return { estado: "error", mensaje: validado.error.issues[0].message, email };

  const origen = (await headers()).get("origin") ?? "http://localhost:3000";
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origen}/auth/callback`, shouldCreateUser: true },
  });

  if (error) {
    const mensaje =
      error.status === 429
        ? "Pediste varios enlaces seguidos. Esperá unos minutos y probá de nuevo."
        : "No pudimos mandar el enlace. Probá de nuevo en un rato.";
    return { estado: "error", mensaje, email };
  }
  return { estado: "enviado", email };
}

export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/ingresar");
}
