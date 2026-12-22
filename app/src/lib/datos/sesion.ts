import { cache } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";

/** Cliente de Supabase, usuario y taller del pedido actual. Sin sesión, manda a /ingresar. */
export const sesion = cache(async () => {
  // Todo lo que sigue es por pedido (sesión, hora actual dentro de Supabase): no va en el HTML estático.
  await io();
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/ingresar");
  const { data: miembro, error } = await supabase
    .from("taller_miembros")
    .select("taller_id")
    .eq("user_id", data.user.id)
    .order("created_at")
    .order("taller_id")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!miembro) {
    const estado = await supabase.rpc("estado_admin");
    if (estado.data === "suspendida") redirect("/suspendida");
    throw new Error("Tu usuario no tiene un taller asociado.");
  }
  return { supabase, usuario: data.user, tallerId: miembro.taller_id as string };
});
