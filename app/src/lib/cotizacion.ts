import { armarReceta, analizarCanal } from "./calculo-producto";
import { costoReceta, netoCanal, precioDirecto, precioVenta, type Canal } from "./costos";
import type { CanalVenta, Insumo, Taller } from "./datos/tipos";
import { VENTA_DIRECTA } from "./presupuesto";

export type DatosReceta = Parameters<typeof armarReceta>[0];
export type Material = Pick<Insumo, "tipo" | "nombre" | "precioUnidad">;
export type Linea = { insumoId: string; cantidad: number; indice?: number | null };
export type TallerCotizacion = Pick<Taller, "precioKwh" | "horaTrabajo" | "reservaFallas" | "multObjetivo" | "multMinimo">;

export function cotizar(
  datos: DatosReceta, lineas: Linea[], insumos: ReadonlyMap<string, Material>,
  impresora: Parameters<typeof armarReceta>[3], taller: TallerCotizacion, canales: CanalVenta[], mult: number,
) {
  const { receta, sinPrecio } = armarReceta(datos, lineas, insumos, impresora, taller);
  const costo = costoReceta(receta);
  const directo = precioVenta(costo.unidad, VENTA_DIRECTA, mult);
  const precios = canales.map((canal) => {
    const precio = canal.comisionPct + canal.iibbPct >= 1 ? null : precioVenta(costo.unidad, canal, mult);
    return analizarCanal(canal, precio, costo.unidad, datos, taller);
  });
  return { receta, costo, sinPrecio, directo, precios };
}

/** Escenario conservador: la última placa se fabrica completa. El extra del pedido se cobra una vez. */
export function simularVolumen(
  costo: ReturnType<typeof costoReceta>, unidades: number, cantidad: number, extraPedido: number,
  canal: Canal, precioLista: number, descuento: number, objetivo: number,
) {
  if (!Number.isSafeInteger(cantidad) || cantidad < 1 || !Number.isSafeInteger(unidades) || unidades < 1 ||
    !(descuento >= 0 && descuento < 1) || !(extraPedido >= 0) || !(precioLista > 0) ||
    canal.comisionPct + canal.iibbPct >= 1) return null;
  const placas = Math.ceil(cantidad / unidades);
  const unitario = { impresion: costo.impresion * placas / cantidad, insumos: (costo.insumos * placas + extraPedido) / cantidad };
  const minimo = (precioDirecto(unitario, objetivo) + canal.cargoFijo) / (1 - (canal.comisionPct + canal.iibbPct));
  const descuentoMaximo = Math.floor((1 - minimo / precioLista) * 10000 + 1e-8) / 10000;
  const precio = precioLista * (1 - descuento);
  const ganancia = netoCanal(precio, canal).neto - unitario.impresion - unitario.insumos;
  return { placas, precio, total: cantidad * precio, ganancia, gananciaTotal: cantidad * ganancia,
    descuentoMaximo: descuentoMaximo < 0 ? null : descuentoMaximo, minimo: Math.ceil(minimo * 100 - 1e-8) / 100 };
}
