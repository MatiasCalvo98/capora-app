"use server";

import { esPreview } from "@/lib/datos/suscripcion";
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

export async function probarTaller(form:FormData){
  if(!esPreview()) redirect("/ingresar");
  const supabase=await crearClienteServidor();
  const {error}=await supabase.auth.signInWithPassword({
    email:"preview-sprint5b@capora.example",password:process.env.CAPORA_CLAVE_PREVIEW!,
  });
  if(error) redirect("/ingresar?error=enlace");
  if(form.get("destino")==="vivo") redirect("/admin#vivo");
  redirect(form.get("destino")==="admin"?"/admin":form.get("destino")==="inicio"?"/":"/plan");
}

export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/ingresar");
}

export type EstadoContrasena = { mensaje: string; email: string } | null;

/** Ingreso con email y contraseña. Solo para cuentas que ya existen: las nuevas entran por enlace. */
export async function ingresarConContrasena(_previo: EstadoContrasena, datos: FormData): Promise<EstadoContrasena> {
  const email = String(datos.get("email") ?? "").trim();
  const contrasena = String(datos.get("contrasena") ?? "");
  if (!esquema.safeParse({ email }).success) return { mensaje: "Revisá el email: no parece válido.", email };
  if (!contrasena) return { mensaje: "Poné tu contraseña.", email };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email, password: contrasena });
  if (error) {
    const mensaje =
      error.status === 429
        ? "Demasiados intentos. Esperá unos minutos."
        : "El email o la contraseña no coinciden. Si nunca definiste una, entrá con un enlace.";
    return { mensaje, email };
  }
  redirect("/");
}
