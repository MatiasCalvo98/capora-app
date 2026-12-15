"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fallo, falloBase, type Resultado } from "@/lib/acciones";
import { leerCanales, leerImpresoras, leerInsumos, leerTaller, sesion } from "@/lib/datos/leer";
import { prepararProducto } from "@/lib/guardar-cotizacion";

export async function guardarComoProducto(entrada: object, _: Resultado, form: FormData): Promise<Resultado> {
  const nombre = String(form.get("nombre") ?? "").trim();
  if (!nombre) return fallo("Poné un nombre para el producto.");
  const [{ supabase, tallerId }, taller, impresoras, insumos, canales] = await Promise.all([
    sesion(), leerTaller(), leerImpresoras(), leerInsumos(), leerCanales(),
  ]);
  const r = prepararProducto({ ...entrada, nombre }, taller, impresoras, insumos, canales);
  if (r.error != null) return fallo(r.error);
  const { data, error } = await supabase.rpc("guardar_cotizacion", { p_taller: tallerId, p_datos: r.datos });
  if (error || !data) return falloBase(error);
  revalidatePath("/", "layout");
  redirect(`/catalogo/${data}`);
}
