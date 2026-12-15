"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sesion } from "@/lib/datos/leer";
import { exito, fallo, falloBase, type Resultado } from "@/lib/acciones";
import { hoyAR } from "@/lib/format";
import { CONCEPTOS, ESTADOS, MEDIOS, montoCentavos } from "@/lib/pedidos";

const fecha = z.iso.date().nullable();
const id = z.uuid();
const esquema = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("aceptar"), presupuesto: id, entrega: fecha, total: z.int().positive() }),
  z.object({ accion: z.literal("editar"), pedido: id, entrega: fecha, notas: z.string().trim().max(2000) }),
  z.object({ accion: z.literal("estado"), pedido: id, estado: z.enum(Object.keys(ESTADOS)), confirmar: z.boolean() }),
  z.object({ accion: z.literal("cobrar"), pedido: id, clave: id, monto: z.int().positive(),
    medio: z.enum(Object.keys(MEDIOS)), concepto: z.enum(Object.keys(CONCEPTOS)), fecha: z.iso.date() }),
  z.object({ accion: z.literal("anular"), pedido: id, cobro: id, motivo: z.string().trim().min(1).max(300) }),
]);

const mensajes: Record<string,string> = {
  P2002: "El estado cambió. Revisá el pedido antes de continuar.",
  P2003: "El total cambió o no hay ítems con precio. Actualizá el presupuesto.",
  P2004: "El importe supera el saldo, el concepto no coincide o el cobro ya cambió. Revisá los pagos.",
  P2005: "Revisá el cobro y el motivo de la anulación.",
};

async function operar(datos: unknown, mensaje: string): Promise<Resultado> {
  const d = esquema.safeParse(datos);
  if (!d.success) return fallo("Revisá los datos y la fecha.");
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.rpc("operar_pedido", { p_taller: tallerId, p_datos: d.data });
  if (error) return mensajes[error.code] ? fallo(mensajes[error.code]) : falloBase(error);
  if (!data) return fallo("No se guardaron los cambios.");
  revalidatePath("/", "layout");
  if (d.data.accion === "aceptar") redirect("/pedidos/" + data);
  return exito(mensaje);
}

export async function aceptar(presupuesto: string, total: number, _: Resultado, form: FormData) {
  return operar({ accion: "aceptar", presupuesto, total, entrega: form.get("entrega") || null }, "");
}

export async function editar(pedido: string, _: Resultado, form: FormData) {
  return operar({ accion: "editar", pedido, entrega: form.get("entrega") || null, notas: form.get("notas") }, "Pedido actualizado.");
}

export async function cambiar(pedido: string, _: Resultado, form: FormData) {
  const estado = form.get("estado");
  const confirmar = form.get("confirmar") === "si";
  if (estado === "entregado" && !confirmar) return fallo("Confirmá la entrega para continuar.");
  if (estado === "cancelado" && !confirmar) return fallo("Confirmá la cancelación para continuar.");
  return operar({ accion: "estado", pedido, estado, confirmar }, "Estado actualizado.");
}

export async function cobrar(pedido: string, clave: string, _: Resultado, form: FormData) {
  const monto = montoCentavos(String(form.get("monto") ?? ""));
  if (!monto) return fallo("Indicá un importe positivo con hasta dos decimales.");
  const fecha = String(form.get("fecha") ?? "");
  if (!fecha || fecha > hoyAR()) return fallo("Elegí una fecha de cobro hasta hoy.");
  return operar({ accion: "cobrar", pedido, clave, monto, fecha,
    concepto: form.get("concepto"), medio: form.get("medio") }, "Cobro registrado.");
}

export async function anular(pedido: string, cobro: string, _: Resultado, form: FormData) {
  const motivo = String(form.get("motivo") ?? "").trim();
  if (!motivo) return fallo("Escribí por qué anulás este cobro.");
  return operar({ accion: "anular", pedido, cobro, motivo }, "Cobro anulado.");
}
