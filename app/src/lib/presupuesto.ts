import { estadoMultiplicador, multiplicadorReal, netoCanal, type Canal, type CostoUnidad, type EstadoMargen } from "./costos";
import { formatPct } from "./format";

/** Cálculo de un presupuesto. Funciones puras, en pesos. */

export type ItemCalculable = {
  cantidad: number;
  precioUnitario: number;
  /** Costo por unidad al momento de presupuestar (0 si es un ítem a medida sin costo). */
  costo: CostoUnidad;
};

export const VENTA_DIRECTA: Canal = { nombre: "Venta directa", comisionPct: 0, cargoFijo: 0, iibbPct: 0 };

export type LineaCalculada = {
  subtotal: number;
  /** Lo que te queda por todas las unidades, después del descuento, comisiones y costos. null sin costo cargado. */
  ganancia: number | null;
  multiplicador: number | null;
  estado: EstadoMargen | null;
};

export function calcularPresupuesto<T extends ItemCalculable>(
  items: T[],
  opciones: { descuentoPct: number; senaPct: number; canal: Canal | null; multObjetivo: number; multMinimo: number },
) {
  const canal = opciones.canal ?? VENTA_DIRECTA;
  const lineas = items.map((item): T & LineaCalculada => {
    const subtotal = item.cantidad * item.precioUnitario;
    const precioFinal = item.precioUnitario * (1 - opciones.descuentoPct);
    const costoUnidad = item.costo.impresion + item.costo.insumos;
    if (costoUnidad <= 0) return { ...item, subtotal, ganancia: null, multiplicador: null, estado: null };
    const ganancia = (netoCanal(precioFinal, canal).neto - costoUnidad) * item.cantidad;
    const multiplicador = multiplicadorReal(precioFinal, item.costo, canal);
    return {
      ...item,
      subtotal,
      ganancia,
      multiplicador,
      estado: multiplicador != null ? estadoMultiplicador(multiplicador, opciones.multObjetivo, opciones.multMinimo) : ganancia > 0 ? "rinde" : "norinde",
    };
  });
  const subtotal = lineas.reduce((s, l) => s + l.subtotal, 0);
  const descuento = subtotal * opciones.descuentoPct;
  const total = subtotal - descuento;
  const sena = Math.round(total * opciones.senaPct);
  const conCosto = lineas.filter((l) => l.ganancia != null);
  return {
    lineas,
    subtotal,
    descuento,
    total,
    sena,
    saldo: total - sena,
    /** Ganancia de las líneas con costo; `sinCosto` cuenta las que no lo tienen. */
    ganancia: conCosto.reduce((s, l) => s + (l.ganancia ?? 0), 0),
    sinCosto: lineas.length - conCosto.length,
  };
}

/** Texto para mandar por WhatsApp. */
export function textoWhatsapp(p: {
  taller: string;
  numero: number;
  cliente: string | null;
  items: { descripcion: string; cantidad: number; subtotal: number }[];
  descuento: number;
  descuentoPct: number;
  total: number;
  sena: number;
  senaPct: number;
  validoHasta: string | null;
  notas: string | null;
  formatear: (n: number) => string;
  fecha: (iso: string) => string;
}) {
  const cantidad = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 3 });
  const lineas = [
    `*${p.taller}* · Presupuesto N.º ${p.numero}`,
    p.cliente ? `Para ${p.cliente}` : null,
    "",
    ...p.items.map((i) => `• ${cantidad(i.cantidad)} × ${i.descripcion}: ${p.formatear(i.subtotal)}`),
    "",
    p.descuento > 0 ? `Descuento ${formatPct(p.descuentoPct)}: −${p.formatear(p.descuento)}` : null,
    `*Total: ${p.formatear(p.total)}*`,
    p.sena > 0 ? `Seña para empezar (${formatPct(p.senaPct)}): ${p.formatear(p.sena)}` : null,
    p.validoHasta ? `Válido hasta el ${p.fecha(p.validoHasta)}` : null,
    p.notas ? `\n${p.notas}` : null,
  ];
  return lineas.filter((l) => l != null).join("\n");
}
