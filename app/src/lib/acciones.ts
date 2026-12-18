/** Resultado de una acción de formulario, para mostrar debajo del botón. */
export type Resultado = { ok: boolean; mensaje: string; vez: number } | null;

export const exito = (mensaje = "Guardado."): Resultado => ({ ok: true, mensaje, vez: Date.now() });
export const fallo = (mensaje: string): Resultado => ({ ok: false, mensaje, vez: Date.now() });

/** Traduce errores de Supabase a algo entendible. */
export function falloBase(error: { message?: string; code?: string } | null): Resultado {
  if (error?.code === "P5100") return fallo(error.message ?? "Revisá los límites en Mi plan.");
  if (error?.code === "P3001") return fallo("Revisá los materiales, las cantidades y el motivo.");
  if (error?.code === "P3002") return fallo("No alcanza el stock físico. Revisá las cantidades o cargá la reposición.");
  if (error?.code === "P3003") return fallo("Confirmá el consumo de cada insumo reservado. Si no lo usaste, indicá 0.");
  if (error?.code === "P3004") return fallo("La operación ya cambió. Actualizá la ficha antes de continuar.");
  if (error?.code === "P3005") return fallo("Con inventario activo se conservan tipo y unidad. Para archivar, dejá el stock y las reservas en cero.");
  if (error?.code === "P2001") return fallo("El presupuesto ya tiene un pedido. El acuerdo se conserva sin cambios.");
  if (error?.code === "PGRST202" || error?.code === "PGRST204") return fallo("La base todavía no tiene la actualización de cotizaciones. No se guardó el cambio.");
  if (error?.code === "23503") return fallo("No se puede borrar: se usa en otro lado (por ejemplo, en una receta).");
  if (error?.code === "23514") return fallo("Algún valor está fuera de rango. Revisá los números.");
  return fallo("No se pudo guardar. Probá de nuevo.");
}
