import { leerNumero } from "./numeros";

// Ejemplo editable en ARS. Las horas son una meta de recuperación, no una vida útil garantizada.
export const referencia = { valor: "920000", horas: "4200", porcentaje: "5" };

export function leerDesgaste(texto: string) {
  const n = leerNumero(texto);
  if (n == null || n < 0 || n > 1e8 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return null;
  return n;
}

export function estimarDesgaste(datos: typeof referencia & { repuestos?: string }) {
  const valor = leerDesgaste(datos.valor);
  const horas = leerNumero(datos.horas);
  const porcentaje = leerDesgaste(datos.porcentaje);
  if (valor == null || horas == null || horas <= 0 || horas > 1e6) return null;
  const mantenimiento = datos.repuestos != null ? leerDesgaste(datos.repuestos)
    : porcentaje != null && porcentaje <= 100 ? valor * porcentaje / 100 : null;
  if (mantenimiento == null) return null;
  const hora = Math.round((valor + mantenimiento) * 100 / horas) / 100;
  return hora <= 1e8 ? hora : null;
}

export const DESGASTE_INICIAL = estimarDesgaste(referencia)!;
