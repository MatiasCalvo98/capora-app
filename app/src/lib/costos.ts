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

export type Extras = {
  financiacionPct: number;
  publicidadPct: number;
  envio: number;
  otros: number;
  tramos: { desde: number; cargo: number }[];
};

export type Canal = {
  extras?: Extras;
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
  const e = canal.extras;
  const cargoFijo = e?.tramos.findLast(t => precio + 1e-9 >= t.desde)?.cargo ?? canal.cargoFijo;
  const cargos = { comision: precio * canal.comisionPct, cargoFijo, iibb: precio * canal.iibbPct,
    financiacion: precio * (e?.financiacionPct ?? 0), publicidad: precio * (e?.publicidadPct ?? 0),
    envio: e?.envio ?? 0, otros: e?.otros ?? 0 };
  return { ...cargos, neto: precio - Object.values(cargos).reduce((a,b) => a+b, 0) };
}

export function tasa(c: Canal) {
  return Math.round((c.comisionPct + c.iibbPct + (c.extras?.financiacionPct ?? 0) + (c.extras?.publicidadPct ?? 0))*1e10)/1e10;
}

/** El neto no siempre crece con el precio. Probar el primer precio viable de cada tramo. */
function pasosParaNeto(neto: number, c: Canal, paso: number) {
  const divisor = 1 - tasa(c);
  if (divisor <= 0 || paso <= 0) throw new Error("Las comisiones de " + c.nombre + " se llevan todo el precio.");
  const tramos = [{desde:0,cargo:c.cargoFijo}, ...(c.extras?.tramos ?? [])];
  for (const [i,t] of tramos.entries()) {
    const base = (neto + t.cargo + (c.extras?.envio ?? 0) + (c.extras?.otros ?? 0)) / divisor;
    const pasos = Math.ceil(Math.max(base,t.desde) / paso - 1e-9);
    if (pasos * paso + 1e-9 < (tramos[i+1]?.desde ?? Infinity)) return pasos;
  }
  throw new Error("Revisá el importe del canal.");
}

export function precioParaNeto(neto: number, c: Canal, paso = 0.01) {
  return aPesos(aCentavos(pasosParaNeto(neto,c,paso) * paso));
}

/** Cada centésima de descuento equivale a una diezmilésima del precio de lista. */
export function descuentoParaNeto(neto: number, c: Canal, lista: number) {
  const pasos = Math.max(1,pasosParaNeto(neto,c,lista/10000));
  return pasos > 10000 ? null : (10000-pasos)/10000;
}

export function precioSugerido(costo: CostoUnidad, canal: Canal, multiplicador = MULTIPLICADOR_OBJETIVO, redondeo = 100): number {
  return precioParaNeto(precioDirecto(costo, multiplicador), canal, redondeo);
}

export function esDirecto(c: Canal) {
  return !tasa(c) && !c.cargoFijo && !c.extras?.envio && !c.extras?.otros && !c.extras?.tramos.length;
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
