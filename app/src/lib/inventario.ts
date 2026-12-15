import { leerNumero } from "./numeros";

export type MaterialStock = { insumo: string; cantidad: number };
export type Reserva = { pedido_id: string; cantidad: number; creada_at: string };
export const mil = (n: number) => Math.round(n * 1000);
export const cantidadTexto = (n: number, unidad: string) =>
  n.toLocaleString("es-AR", { maximumFractionDigits: 3 }) + " " + unidad;

export function leerCantidad(valor: FormDataEntryValue | null) {
  const t = String(valor ?? "").trim();
  if (!/^-?(?:\d{1,3}(?:\.\d{3})+(?:,\d{1,3})?|\d+(?:[.,]\d{1,3})?)$/.test(t)) return null;
  const n = leerNumero(t);
  return n != null && Math.abs(n) < 1e12 ? n : null;
}

export function agrupar(lineas: MaterialStock[]) {
  const totales = new Map<string, number>();
  for (const { insumo, cantidad } of lineas) totales.set(insumo, (totales.get(insumo) ?? 0) + mil(cantidad));
  return Array.from(totales, ([insumo, n]) => ({ insumo, cantidad: n / 1000 }));
}

// La reserva más antigua tiene prioridad al señalar qué pedidos necesitan reposición.
export function disponibilidad(fisico: number, minimo: number, reservas: Reserva[]) {
  const faltantes: Record<string, number> = {};
  let libre = mil(fisico);
  for (const r of [...reservas].sort((a,b) => a.creada_at.localeCompare(b.creada_at) || a.pedido_id.localeCompare(b.pedido_id))) {
    const falta = mil(r.cantidad) - Math.max(0, libre);
    if (falta > 0) faltantes[r.pedido_id] = falta / 1000;
    libre -= mil(r.cantidad);
  }
  return { fisico, minimo, reservado: (mil(fisico)-libre)/1000, disponible: libre/1000,
    bajo: libre <= mil(minimo), faltantes };
}

export function resumenMes(movimientos: { tipo: string; cantidad: number; insumo_id: string }[],
  fallas: { costo_centavos: number | null }[], filamentos: Set<string>) {
  let usados = 0, merma = 0;
  for (const m of movimientos) {
    if (!filamentos.has(m.insumo_id)) continue;
    if (m.tipo === "consumo") usados -= mil(m.cantidad);
    if (m.tipo === "falla") merma -= mil(m.cantidad);
  }
  return { gramos: (usados+merma)/1000, perdidos: merma/1000,
    costo: fallas.reduce((a,f) => a + Number(f.costo_centavos ?? 0),0)/100,
    incompletas: fallas.filter(f => f.costo_centavos == null).length };
}
