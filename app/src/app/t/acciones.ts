"use server";
import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/server";
import { consulta, ruta } from "@/lib/tienda";
import { optimizar } from "@/lib/datos/fotos-tienda";

export async function enviar(slug: string, datos: unknown, form: FormData) {
  const r = consulta.safeParse(datos);
  if (!ruta.safeParse(slug).success || !r.success)
    return "Completá tu nombre, WhatsApp y el detalle de la consulta.";
  let imagen;
  if (form.has("foto")) {
    try {
      imagen = await optimizar(form.get("foto"));
    } catch {
      return "Probá con otra imagen JPG, PNG o WebP.";
    }
  }
  const db = await crearClienteServidor();
  const { data, error } = await db.rpc("tienda_recibir", {
    ruta: slug,
    d: { ...r.data, accion: "consulta", imagen },
  });
  if (error?.code === "P6004") return "El taller alcanzó el límite diario de fotos. Podés enviar la consulta sin adjunto.";
  if (error?.code === "P6002") return "Recibimos varias consultas. Volvé a probar en diez minutos.";
  return error || !data ? "No pudimos enviarla. Actualizá la página para revisar disponibilidad y precios." : "";
}
export async function registrar(slug: string, accion: string, id?: string) {
  if (
    !ruta.safeParse(slug).success ||
    !["visita", "vista", "whatsapp"].includes(accion) ||
    (id && !z.uuid().safeParse(id).success)
  )
    return;
  const db = await crearClienteServidor();
  await db.rpc("tienda_recibir", { ruta: slug, d: { accion, id } });
}
