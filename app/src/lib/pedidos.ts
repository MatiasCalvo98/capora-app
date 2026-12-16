import { aCentavos, aPesos, leerNumero } from "./numeros";

export const ESTADOS = {
  por_imprimir: "Por imprimir", imprimiendo: "Imprimiendo", para_entregar: "Para entregar",
  entregado: "Entregado", cancelado: "Cancelado",
};
export type EstadoPedido = keyof typeof ESTADOS;
export const ACTIVOS = ["por_imprimir", "imprimiendo", "para_entregar"] as const;
export const MEDIOS = { transferencia: "Transferencia", efectivo: "Efectivo", mercado_pago: "Mercado Pago", tarjeta: "Tarjeta", otro: "Otro" };
export const CONCEPTOS = { sena: "Seña", parcial: "Pago parcial", saldo: "Saldo", total: "Pago completo" };

export type ResumenPedido = { estado: EstadoPedido; total: number; cobrado: number; entrega: string | null };
export type Pedido = ResumenPedido & {
  id: string; numero: number; presupuestoId: string | null; cliente: { id: string; nombre: string; contacto: string | null } | null;
  consumido: boolean; faltante?: boolean;
  creado: string; finalizado: string | null; notas: string | null; canal: string; descuento: number; sena: number;
  condiciones?: import("./costos").Canal;
  reserva?: number | null;
  items: { descripcion: string; cantidad: number; precio: number; productoId?: string | null;
    costo?: number; impresion?: number; insumos?: number }[];
};
export type Cobro = {
  id: string; monto: number; fecha: string; medio: keyof typeof MEDIOS; concepto: keyof typeof CONCEPTOS;
  anulado: string | null; motivo: string | null;
};

export const activo = (p: ResumenPedido) => p.estado !== "cancelado" && p.estado !== "entregado";
export const atrasado = (p: ResumenPedido, hoy: string) => activo(p) && !!p.entrega && p.entrega < hoy;
export const saldo = (p: ResumenPedido) => p.estado === "cancelado" ? 0 : aPesos(aCentavos(p.total) - aCentavos(p.cobrado));
export const estadoCobro = (p: ResumenPedido) =>
  p.estado === "cancelado" ? (p.cobrado ? "Revisar cobro" : "Cancelado") :
    saldo(p) <= 0 ? "Cobrado" : p.cobrado > 0 ? "Parcial" : "Sin cobrar";

export function indicadores(pedidos: ResumenPedido[], hoy: string) {
  const activos = pedidos.filter(activo);
  const sumar = (importe: (p: ResumenPedido) => number) =>
    aPesos(pedidos.reduce((s, p) => s + aCentavos(importe(p)), 0));
  return {
    activos: activos.length,
    hoy: activos.filter(p => p.entrega === hoy).length,
    atrasados: activos.filter(p => atrasado(p, hoy)).length,
    listos: activos.filter(p => p.estado === "para_entregar").length,
    pendiente: sumar(saldo),
    comprado: sumar(p => p.estado === "cancelado" ? 0 : p.total),
    revisar: sumar(p => p.estado === "cancelado" ? p.cobrado : 0),
  };
}

export function montoCentavos(valor: string) {
  const t = valor.replace(/^\$\s*/, "").trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$|^\d+\.\d{1,2}$/.test(t)) return null;
  const monto = aCentavos(leerNumero(t) ?? 0);
  return Number.isSafeInteger(monto) && monto > 0 ? monto : null;
}

export const normalizar = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
export function coincideCliente(c: {nombre: string; contacto: string | null}, texto: string) {
  const q = normalizar(texto);
  const telefono = q.replace(/\D/g, "");
  return normalizar(c.nombre + " " + (c.contacto ?? "")).includes(q) ||
    (!!telefono && /^[+0-9\s()-]+$/.test(q) && (c.contacto ?? "").replace(/\D/g, "").includes(telefono));
}
