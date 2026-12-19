"use server";

import { revalidatePath } from "next/cache";
import { exito, fallo, falloBase, type Resultado } from "@/lib/acciones";
import { z } from "zod";
import { leerDesgaste } from "@/lib/desgaste";
import { aCentavos } from "@/lib/numeros";
import { leerCanales, leerImpresoras, leerInsumos, leerTaller, sesion } from "@/lib/datos/leer";
import { prepararProducto } from "@/lib/guardar-cotizacion";

export async function guardarDesgaste(id: string, anterior: number, texto: string): Promise<Resultado> {
  if (!z.uuid().safeParse(id).success || typeof texto !== "string" || texto.length > 20 ||
      !Number.isFinite(anterior) || anterior < 0) return fallo("Revisá la impresora y su tarifa.");
  const tarifa = leerDesgaste(texto);
  if (tarifa == null) return fallo("Revisá el desgaste por hora.");
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.from("impresoras")
    .update({ amortizacion_hora_centavos: aCentavos(tarifa) })
    .eq("taller_id", tallerId).eq("id", id).eq("activa", true)
    .eq("amortizacion_hora_centavos", aCentavos(anterior)).select("id").maybeSingle();
  if (error) return falloBase(error);
  if (!data) return fallo("La impresora cambió. Actualizá la página antes de guardar.");
  revalidatePath("/", "layout");
  return exito("Desgaste guardado para esta impresora.");
}

export async function guardarComoProducto(entrada: object, form: FormData): Promise<Resultado | { productoId: string }> {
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
  return { productoId: data };
}
