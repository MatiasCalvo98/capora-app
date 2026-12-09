/**
 * Cálculo de costos y márgenes de Capora.
 * Funciones puras, en pesos (number). La base guarda centavos; se convierte al leer.
 */

export type LineaReceta = {
  concepto: "filamento" | "impresora" | "tiempo" | "insumo" | "packaging";
  nombre: string;
  /** Gramos, minutos o unidades por placa, según el concepto. */
  cantidad: number;
  /** Precio por gramo, por minuto o por unidad, con precios de hoy. */
  precioUnitario: number;
};

export type Receta = {
  lineas: LineaReceta[];
  unidadesPorPlaca: number;
  /** Proporción sobre el subtotal, ej. 0.05. */
  reservaFallas: number;
};

export type Canal = {
  nombre: string;
  /** Comisión del canal sobre el precio, ej. 0.15. */
  comisionPct: number;
  /** Cargo fijo por unidad vendida, en pesos. */
  cargoFijo: number;
  /** Ingresos Brutos sobre el precio, ej. 0.035. */
  iibbPct: number;
};

export type EstadoMargen = "rinde" | "justo" | "norinde";

export const MARGEN_OBJETIVO = 0.3;
export const MARGEN_PISO = 0.15;

export function costoLinea(linea: LineaReceta): number {
  return linea.cantidad * linea.precioUnitario;
}

export function costoReceta(receta: Receta) {
  if (receta.unidadesPorPlaca <= 0) throw new Error("La placa tiene que tener al menos una unidad.");
  const subtotal = receta.lineas.reduce((s, l) => s + costoLinea(l), 0);
  const reserva = subtotal * receta.reservaFallas;
  const totalPlaca = subtotal + reserva;
  return { subtotal, reserva, totalPlaca, porUnidad: totalPlaca / receta.unidadesPorPlaca };
}

export function margenCanal(precio: number, costoUnidad: number, canal: Canal) {
  const comision = precio * canal.comisionPct;
  const iibb = precio * canal.iibbPct;
  const ganancia = precio - comision - canal.cargoFijo - iibb - costoUnidad;
  return { comision, cargoFijo: canal.cargoFijo, iibb, ganancia, margen: precio > 0 ? ganancia / precio : 0 };
}

export function estadoMargen(margen: number, objetivo = MARGEN_OBJETIVO, piso = MARGEN_PISO): EstadoMargen {
  if (margen >= objetivo) return "rinde";
  if (margen >= piso) return "justo";
  return "norinde";
}

/** Precio mínimo para llegar al margen objetivo en un canal, redondeado hacia arriba a múltiplos de `redondeo`. */
export function precioSugerido(costoUnidad: number, canal: Canal, objetivo = MARGEN_OBJETIVO, redondeo = 100): number {
  const divisor = 1 - canal.comisionPct - canal.iibbPct - objetivo;
  if (divisor <= 0) throw new Error(`Con las comisiones de ${canal.nombre} no se puede llegar a ese margen.`);
  const exacto = (costoUnidad + canal.cargoFijo) / divisor;
  return Math.ceil(exacto / redondeo) * redondeo;
}

export function gananciaPorHora(gananciaUnidad: number, unidadesPorPlaca: number, minutosPlaca: number): number {
  if (minutosPlaca <= 0) return 0;
  return (gananciaUnidad * unidadesPorPlaca) / (minutosPlaca / 60);
}
