/** Resultado de una acción de formulario, para mostrar debajo del botón. */
export type Resultado = { ok: boolean; mensaje: string; vez: number } | null;

export const exito = (mensaje = "Guardado."): Resultado => ({ ok: true, mensaje, vez: Date.now() });
export const fallo = (mensaje: string): Resultado => ({ ok: false, mensaje, vez: Date.now() });

/** Traduce errores de Supabase a algo entendible. */
export function falloBase(error: { message?: string; code?: string } | null): Resultado {
  if (error?.code === "P2001") return fallo("El presupuesto ya tiene un pedido. El acuerdo se conserva sin cambios.");
  if (error?.code === "PGRST202" || error?.code === "PGRST204") return fallo("La base todavía no tiene la actualización de cotizaciones. No se guardó el cambio.");
  if (error?.code === "23503") return fallo("No se puede borrar: se usa en otro lado (por ejemplo, en una receta).");
  if (error?.code === "23514") return fallo("Algún valor está fuera de rango. Revisá los números.");
  return fallo("No se pudo guardar. Probá de nuevo.");
}
