"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sesion } from "@/lib/datos/leer";
import { destinos } from "@/lib/produccion";

const id = z.uuid(),
  opcional = z.union([id, z.literal("")]).optional();
const unidades = z.coerce.number().int().min(1).max(1000000);
const minutos = z.coerce.number().int().min(1).max(525600);
const nombre = z.string().trim().max(120);
const acciones = z.discriminatedUnion("accion", [
  z.object({ accion: z.enum(["codigo", "revocar"]), maquina: id }),
  z.object({
    accion: z.literal("editar"),
    placa: id,
    nombre,
    unidades,
    tanda: opcional,
    destino: z.enum(Object.keys(destinos)),
    pedido: opcional,
    insumo: opcional,
    gramos: z.union([z.literal(""), z.coerce.number().positive().max(99999999)]),
    estimados: z.union([z.literal(""), minutos]),
  }),
  z.object({ accion: z.literal("consumo"), placa: id }),
  z.object({ accion: z.enum(["incluir", "excluir", "cancelada"]), placa: id }),
  z.object({ accion: z.literal("destino"), placa: id, destino: z.enum(Object.keys(destinos)) }),
  z.object({ accion: z.literal("falla"), placa: id, motivo: z.string().trim().min(1).max(300) }),
  z.object({ accion: z.literal("quitar"), tanda: id }),
  z.object({
    accion: z.literal("reprogramar"),
    tanda: id,
    nombre: nombre.min(1),
    maquina: id,
    unidades,
    estimados: minutos,
    prioridad: z.coerce.number().int().min(1).max(3),
    pedido: opcional,
    fecha: z.union([z.iso.date(), z.literal("")]),
  }),
  z.object({
    accion: z.literal("planificar"),
    nombre: nombre.min(1),
    maquina: id,
    unidades,
    rendimiento: unidades,
    estimados: minutos,
    prioridad: z.coerce.number().int().min(1).max(3),
    pedido: opcional,
    fecha: z.union([z.iso.date(), z.literal("")]),
  }),
]);
export async function ejecutar(form: FormData) {
  const datos = acciones.safeParse(Object.fromEntries(form));
  if (!datos.success) return { error: "Revisá los campos de la operación." };
  const p = datos.data;
  if (p.accion === "editar" && !p.tanda) {
    if (p.destino !== "pedido") p.pedido = "";
    if (p.destino === "pedido" && !p.pedido) return { error: "Elegí el pedido." };
  }
  if (p.accion === "editar" && Boolean(p.gramos) !== Boolean(p.insumo))
    return { error: "Completá el filamento y los gramos juntos." };
  if (p.accion === "planificar" && Math.ceil(p.unidades / p.rendimiento) > 200)
    return { error: "Podés programar hasta 200 tandas por vez." };
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.rpc("producir", { p_taller: tallerId, p });
  if (error?.code === "P5100") return { error: error.message };
  if (error?.code === "P5001")
    return { error: "Volvé a incluir esta placa en las estadísticas antes de vincularla." };
  if (error)
    return {
      error:
        error.code === "P3002"
          ? "Stock insuficiente o sin seguimiento."
          : "No se guardó. Revisá los datos y el estado del pedido o actualizá la página.",
    };
  if (p.accion === "codigo") return { codigo: String(data) };
  revalidatePath("/", "layout");
  return { ok: true };
}
