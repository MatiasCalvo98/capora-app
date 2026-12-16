import { cache } from "react";
import { sesion } from "./leer";
import { aPesos } from "../numeros";
import type { Pedido, Cobro } from "../pedidos";

const CAMPOS = `id, numero, presupuesto_id, estado, consumo_at, entrega_fecha, created_at, finalizado_at, total_centavos, cobrado_centavos,
  sena_centavos, descuento_pct, notas, reserva_centavos, canal_historico, clientes(id,nombre,contacto),
  pedido_items(descripcion,cantidad,precio_unitario_centavos,orden,producto_id,costo_unitario_centavos,costo_impresion_centavos,costo_insumos_centavos)`;

type Fila = {
  id: string; numero: number; presupuesto_id: string | null; estado: Pedido["estado"]; entrega_fecha: string | null;
  consumo_at: string | null; created_at: string; finalizado_at: string | null; total_centavos: number; cobrado_centavos: number; sena_centavos: number; descuento_pct: number;
  notas: string | null; reserva_centavos:number|null; canal_historico: Pedido['condiciones'] | null; clientes: Pedido["cliente"];
  pedido_items: { descripcion: string; cantidad: number; precio_unitario_centavos: number; orden: number; producto_id:string|null; costo_unitario_centavos:number; costo_impresion_centavos:number; costo_insumos_centavos:number }[];
};

function mapear(f: Fila): Pedido {
  return {
    id: f.id, numero: f.numero, presupuestoId: f.presupuesto_id, cliente: f.clientes, creado: f.created_at, finalizado: f.finalizado_at,
    estado: f.estado, consumido: !!f.consumo_at, entrega: f.entrega_fecha, total: aPesos(f.total_centavos), cobrado: aPesos(f.cobrado_centavos),
    sena: aPesos(f.sena_centavos), descuento: Number(f.descuento_pct), notas: f.notas,
    condiciones: f.canal_historico ?? undefined, reserva:f.reserva_centavos == null ? null : aPesos(f.reserva_centavos),
    canal: f.canal_historico?.nombre ?? "Venta directa",
    items: f.pedido_items.sort((a,b) => a.orden - b.orden).map(i => ({
      productoId:i.producto_id, costo:aPesos(i.costo_unitario_centavos),
      impresion:aPesos(i.costo_impresion_centavos), insumos:aPesos(i.costo_insumos_centavos),
      descripcion: i.descripcion, cantidad: Number(i.cantidad), precio: aPesos(i.precio_unitario_centavos),
    })),
  };
}

// Paginar por un orden estable evita truncar saldos al llegar al límite de la API.
export const leerPedidos = cache(async (clienteId?: string): Promise<Pedido[]> => {
  const { supabase, tallerId } = await sesion();
  const pedidos: Pedido[] = [];
  for (let desde = 0; ; desde += 500) {
    let q = supabase.from("pedidos").select(CAMPOS).eq("taller_id", tallerId);
    if (clienteId) q = q.eq("cliente_id", clienteId);
    const { data, error } = await q.order("numero", { ascending: false }).range(desde, desde + 499);
    if (error) throw error;
    pedidos.push(...(data as unknown as Fila[]).map(mapear));
    if (data.length < 500) return pedidos;
  }
});

export const leerPedido = cache(async (id: string): Promise<Pedido | null> => {
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.from("pedidos").select(CAMPOS).eq("taller_id", tallerId).eq("id", id).maybeSingle();
  if (error?.code === "22P02") return null;
  if (error) throw error;
  return data ? mapear(data as unknown as Fila) : null;
});

export async function pedidoDePresupuesto(id: string): Promise<{ id: string; numero: number } | null> {
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.from("pedidos").select("id, numero").eq("taller_id", tallerId).eq("presupuesto_id", id).maybeSingle();
  if (error?.code === "22P02") return null;
  if (error) throw error;
  return data;
}

export async function leerCobros(pedidoId: string): Promise<Cobro[]> {
  const { supabase } = await sesion();
  const { data, error } = await supabase.from("cobros").select("id,fecha,medio,concepto,monto_centavos,anulado_at,motivo_anulacion")
    .eq("pedido_id", pedidoId).order("created_at", { ascending: false });
  if (error) throw error;
  return data.map(c => ({ id: c.id, monto: aPesos(c.monto_centavos), fecha: c.fecha, medio: c.medio,
    concepto: c.concepto, anulado: c.anulado_at, motivo: c.motivo_anulacion }));
}
