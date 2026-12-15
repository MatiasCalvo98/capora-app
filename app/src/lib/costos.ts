/**
 * Cálculo de costos y precios de Capora. Funciones puras, en pesos.
 *
 * Regla de precio (el estándar de los talleres):
 *   precio de venta directa = costo de impresión × multiplicador + insumos con 30% de recargo
 * donde el costo de impresión es filamento + luz + desgaste de la máquina + tu trabajo + margen de error.
 * En cada canal se agregan sus comisiones para que te quede lo mismo que en venta directa.
 */

import { aCentavos, aPesos } from "./numeros";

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
  /** Margen de error sobre el costo de impresión, ej. 0.05. */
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

/** Multiplicadores de referencia sobre el costo de impresión. */
export const MULTIPLICADORES = [
  { valor: 2, uso: "Alto volumen o descuento" },
  { valor: 2.5, uso: "Volumen medio" },
  { valor: 3, uso: "Mayorista" },
  { valor: 3.5, uso: "Intermedio" },
  { valor: 4, uso: "Minorista" },
  { valor: 5, uso: "Llaveros y piezas chicas" },
] as const;

export const MULTIPLICADOR_OBJETIVO = 3;
export const MULTIPLICADOR_MINIMO = 2;
/** Los insumos (imanes, cajas…) no se multiplican: se cobran con este recargo. */
export const RECARGO_INSUMOS = 0.3;

const esInsumo = (l: LineaReceta) => l.concepto === "insumo" || l.concepto === "packaging";

export function costoLinea(linea: LineaReceta): number {
  return linea.cantidad * linea.precioUnitario;
}

/** Costo por unidad separado en lo que se multiplica (impresión) y lo que lleva recargo (insumos). */
export type CostoUnidad = { impresion: number; insumos: number };

export function costoReceta(receta: Receta) {
  if (!Number.isSafeInteger(receta.unidadesPorPlaca) || receta.unidadesPorPlaca <= 0) throw new Error("La placa tiene que tener al menos una unidad entera.");
  const subtotalImpresion = receta.lineas.filter((l) => !esInsumo(l)).reduce((s, l) => s + costoLinea(l), 0);
  const insumos = receta.lineas.filter(esInsumo).reduce((s, l) => s + costoLinea(l), 0);
  const reserva = subtotalImpresion * receta.reservaFallas;
  const impresion = subtotalImpresion + reserva;
  const totalPlaca = impresion + insumos;
  const u = receta.unidadesPorPlaca;
  return {
    subtotalImpresion,
    reserva,
    impresion,
    insumos,
    totalPlaca,
    porUnidad: totalPlaca / u,
    unidad: { impresion: impresion / u, insumos: insumos / u } satisfies CostoUnidad,
  };
}

/** Lo que cobrás en venta directa, sin comisiones. */
export function precioDirecto(costo: CostoUnidad, multiplicador: number): number {
  return costo.impresion * multiplicador + costo.insumos * (1 + RECARGO_INSUMOS);
}

/** Lo que te queda de un precio después de las comisiones del canal. */
export function netoCanal(precio: number, canal: Canal) {
  const comision = precio * canal.comisionPct;
  const iibb = precio * canal.iibbPct;
  return { comision, cargoFijo: canal.cargoFijo, iibb, neto: precio - comision - canal.cargoFijo - iibb };
}

/** Precio en un canal para que te quede lo mismo que en venta directa, redondeado hacia arriba. */
export function precioSugerido(costo: CostoUnidad, canal: Canal, multiplicador = MULTIPLICADOR_OBJETIVO, redondeo = 100): number {
  const divisor = 1 - (canal.comisionPct + canal.iibbPct);
  if (divisor <= 0) throw new Error(`Las comisiones de ${canal.nombre} se llevan todo el precio.`);
  const exacto = (precioDirecto(costo, multiplicador) + canal.cargoFijo) / divisor;
  return Math.ceil(exacto / redondeo - 1e-10) * redondeo;
}

export function esDirecto(c: Canal) {
  return !c.comisionPct && !c.iibbPct && !c.cargoFijo;
}

/** Venta directa al centavo. El redondeo comercial se aplica a canales con cargos. */
export function precioVenta(costo: CostoUnidad, canal: Canal, mult: number) {
  return esDirecto(canal) ? aPesos(aCentavos(precioDirecto(costo, mult))) : precioSugerido(costo, canal, mult);
}

/** Multiplicador que realmente estás cobrando con un precio, después de comisiones y del recargo de insumos. */
export function multiplicadorReal(precio: number, costo: CostoUnidad, canal: Canal): number | null {
  if (costo.impresion <= 0) return null;
  const { neto } = netoCanal(precio, canal);
  return (neto - costo.insumos * (1 + RECARGO_INSUMOS)) / costo.impresion;
}

export function estadoMultiplicador(multiplicador: number, objetivo = MULTIPLICADOR_OBJETIVO, minimo = MULTIPLICADOR_MINIMO): EstadoMargen {
  // Tolerancia de 1%: el precio sugerido se redondea y no queda exacto.
  if (multiplicador >= objetivo * 0.99) return "rinde";
  if (multiplicador >= minimo * 0.99) return "justo";
  return "norinde";
}

export function gananciaPorHora(gananciaUnidad: number, unidadesPorPlaca: number, minutosPlaca: number): number {
  if (minutosPlaca <= 0) return 0;
  return (gananciaUnidad * unidadesPorPlaca) / (minutosPlaca / 60);
}

/** El multiplicador se guarda en la base como proporción de margen: ×3 → 0,6667. */
export const margenDeMultiplicador = (m: number) => 1 - 1 / m;
// La base guarda cuatro decimales de margen y el formulario acepta centésimas de multiplicador.
export const multiplicadorDeMargen = (p: number) => (p >= 1 ? 20 : Math.round(100 / (1 - p)) / 100);
