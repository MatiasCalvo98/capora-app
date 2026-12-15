"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sesion } from "@/lib/datos/leer";
import { exito, fallo, falloBase, type Resultado } from "@/lib/acciones";

const ficha = z.object({
  nombre: z.string().trim().min(1).max(160), contacto: z.string().trim().max(200),
  origen: z.string().trim().max(100), notas: z.string().trim().max(2000),
});

export async function guardarCliente(id: string | null, _: Resultado, form: FormData): Promise<Resultado> {
  const r = ficha.safeParse(Object.fromEntries(form));
  if (!r.success || (id !== null && !z.uuid().safeParse(id).success)) return fallo("Revisá el nombre y los datos del cliente.");
  const { supabase, tallerId } = await sesion();
  const { nombre, contacto, origen, notas } = r.data;
  const cambios = { nombre, contacto: contacto || null, origen: origen || null, notas: notas || null };
  const tabla = supabase.from("clientes");
  const q = id ? tabla.update(cambios).eq("id",id).eq("taller_id",tallerId) : tabla.insert({ ...cambios, taller_id: tallerId });
  const { data, error } = await q.select("id").single();
  if (error || !data) return falloBase(error);
  revalidatePath("/", "layout");
  if (!id) redirect("/clientes/" + data.id);
  return exito("Ficha actualizada.");
}
