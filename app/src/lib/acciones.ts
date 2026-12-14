/** Resultado de una acción de formulario, para mostrar debajo del botón. */
export type Resultado = { ok: boolean; mensaje: string; vez: number } | null;

export const exito = (mensaje = "Guardado."): Resultado => ({ ok: true, mensaje, vez: Date.now() });
export const fallo = (mensaje: string): Resultado => ({ ok: false, mensaje, vez: Date.now() });

/** Traduce errores de Supabase a algo entendible. */
export function falloBase(error: { message?: string; code?: string } | null): Resultado {
  if (error?.code === "23503") return fallo("No se puede borrar: se usa en otro lado (por ejemplo, en una receta).");
  if (error?.code === "23514") return fallo("Algún valor está fuera de rango. Revisá los números.");
  return fallo("No se pudo guardar. Probá de nuevo.");
}
