/**
 * Arma la receta de un producto con los precios de hoy y calcula costo, precio sugerido por canal,
 * multiplicador real y ganancia por hora. Funciones puras: sirven en el servidor y en el navegador.
 */
import {
  costoReceta,
  estadoMultiplicador,
  gananciaPorHora,
  multiplicadorReal,
  netoCanal,
  precioVenta,
  type CostoUnidad,
  type EstadoMargen,
  type LineaReceta,
  type Receta,
} from "./costos";
import type { CanalVenta, Impresora, Insumo, LineaProducto, PrecioProducto, Producto, Taller } from "./datos/tipos";

type ConfigCosto = Pick<Taller, "precioKwh" | "horaTrabajo" | "reservaFallas">;

/** Costo por hora de una impresora: desgaste + luz. */
export function costoHoraImpresora(impresora: Pick<Impresora, "amortizacionHora" | "consumoWatts">, precioKwh: number) {
  return impresora.amortizacionHora + (impresora.consumoWatts / 1000) * precioKwh;
}

export function armarReceta(
  producto: Pick<Producto, "minutosImpresion" | "minutosTrabajo" | "unidadesPorPlaca" | "reservaFallas" | "extraPlaca" | "precioKwh">,
  lineas: Pick<LineaProducto, "insumoId" | "cantidad">[],
  insumos: ReadonlyMap<string, Pick<Insumo, "nombre" | "tipo" | "precioUnidad">>,
  impresora: Pick<Impresora, "nombre" | "consumoWatts" | "amortizacionHora"> | null,
  taller: ConfigCosto,
): { receta: Receta; sinPrecio: string[] } {
  const sinPrecio: string[] = [];
  const recetaLineas: LineaReceta[] = lineas.map((l) => {
    const insumo = insumos.get(l.insumoId);
    if (insumo?.precioUnidad == null) sinPrecio.push(insumo?.nombre ?? "Insumo no disponible");
    return {
      concepto: insumo?.tipo ?? "insumo",
      nombre: insumo?.nombre ?? "Insumo borrado",
      cantidad: l.cantidad,
      precioUnitario: insumo?.precioUnidad ?? 0,
    };
  });
  if (producto.minutosImpresion > 0) {
    recetaLineas.push({
      concepto: "impresora",
      nombre: impresora ? impresora.nombre : "Impresora sin elegir",
      cantidad: producto.minutosImpresion,
      precioUnitario: impresora ? costoHoraImpresora(impresora, producto.precioKwh ?? taller.precioKwh) / 60 : 0,
    });
  }
  if (producto.minutosTrabajo > 0) {
    recetaLineas.push({ concepto: "tiempo", nombre: "Tu trabajo", cantidad: producto.minutosTrabajo, precioUnitario: taller.horaTrabajo / 60 });
  }
  if (producto.extraPlaca) {
    recetaLineas.push({ concepto: "insumo", nombre: "Extras por placa", cantidad: 1, precioUnitario: producto.extraPlaca });
  }
  return {
    receta: { lineas: recetaLineas, unidadesPorPlaca: producto.unidadesPorPlaca, reservaFallas: producto.reservaFallas ?? taller.reservaFallas },
    sinPrecio,
  };
}

export type ResultadoCanal = {
  canal: CanalVenta;
  precio: number | null;
  /** Lo que te queda por unidad después de comisiones y de todos los costos. */
  ganancia: number | null;
  /** Multiplicador real sobre el costo de impresión. */
  multiplicador: number | null;
  estado: EstadoMargen | null;
  porHora: number | null;
  sugerido: number | null;
};

export function analizarCanal(
  canal: CanalVenta,
  precio: number | null,
  costo: CostoUnidad,
  producto: Pick<Producto, "unidadesPorPlaca" | "minutosImpresion">,
  taller: Pick<Taller, "multObjetivo" | "multMinimo">,
): ResultadoCanal {
  let sugerido: number | null = null;
  try {
    sugerido = precioVenta(costo, canal, taller.multObjetivo);
  } catch {
    sugerido = null;
  }
  if (precio == null || precio <= 0) return { canal, precio: null, ganancia: null, multiplicador: null, estado: null, porHora: null, sugerido };
  const ganancia = netoCanal(precio, canal).neto - costo.impresion - costo.insumos;
  const multiplicador = multiplicadorReal(precio, costo, canal);
  return {
    canal,
    precio,
    ganancia,
    multiplicador,
    estado: multiplicador != null ? estadoMultiplicador(multiplicador, taller.multObjetivo, taller.multMinimo) : ganancia > 0 ? "rinde" : "norinde",
    porHora: gananciaPorHora(ganancia, producto.unidadesPorPlaca, producto.minutosImpresion),
    sugerido,
  };
}

/** Todo lo calculado de un producto. */
export function analizarProducto(
  datos: { producto: Producto; lineas: LineaProducto[]; precios: PrecioProducto[] },
  contexto: { insumos: Map<string, Insumo>; impresoras: Impresora[]; canales: CanalVenta[]; taller: Taller },
) {
  const { producto } = datos;
  const impresora = contexto.impresoras.find((i) => i.id === producto.impresoraId) ?? null;
  const { receta, sinPrecio } = armarReceta(producto, datos.lineas, contexto.insumos, impresora, contexto.taller);
  const costo = costoReceta(receta);
  const canales = contexto.canales.map((canal) =>
    analizarCanal(canal, datos.precios.find((p) => p.canalId === canal.id)?.precio ?? null, costo.unidad, producto, contexto.taller),
  );
  return { ...datos, impresora, receta, costo, canales, sinPrecio };
}

export type ProductoAnalizado = ReturnType<typeof analizarProducto>;
