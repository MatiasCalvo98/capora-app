import { cache } from "react";
import { aPesos } from "@/lib/numeros";
import { sesion } from "./leer";
import type { Cliente, EstadoPresupuesto, ItemPresupuesto, Presupuesto } from "./tipos";

/* eslint-disable @typescript-eslint/no-explicit-any -- filas crudas de Supabase, se convierten acá */

const CAMPOS =
  "*, clientes(id, nombre, contacto), presupuesto_items(id, materiales, producto_id, descripcion, cantidad, precio_unitario_centavos, costo_impresion_centavos, costo_insumos_centavos, orden)";

const aPresupuesto = (f: any): Presupuesto => ({
  id: f.id,
  numero: f.numero,
  estado: f.estado as EstadoPresupuesto,
  cliente: f.clientes ? { id: f.clientes.id, nombre: f.clientes.nombre, contacto: f.clientes.contacto } : null,
  canalId: f.canal_id,
  canalHistorico: f.canal_historico ?? null,
  validoHasta: f.valido_hasta,
  descuentoPct: Number(f.descuento_pct),
  senaPct: Number(f.sena_pct),
  notas: f.notas,
  creado: f.created_at,
  items: (f.presupuesto_items ?? [])
    .map(
      (i: any): ItemPresupuesto => ({
        id: i.id,
        productoId: i.producto_id,
        materiales: i.materiales ?? [],
        descripcion: i.descripcion,
        cantidad: Number(i.cantidad),
        precioUnitario: aPesos(i.precio_unitario_centavos),
        costo: { impresion: aPesos(i.costo_impresion_centavos ?? 0), insumos: aPesos(i.costo_insumos_centavos ?? 0) },
        orden: i.orden,
      }),
    )
    .sort((a: ItemPresupuesto, b: ItemPresupuesto) => a.orden - b.orden),
});

export const leerPresupuestos = cache(async (clienteId?: string): Promise<Presupuesto[]> => {
  const { supabase, tallerId } = await sesion();
  const resultados: Presupuesto[] = [];
  for (let desde = 0; ; desde += 500) {
    let q = supabase.from("presupuestos").select(CAMPOS).eq("taller_id", tallerId);
    if (clienteId) q = q.eq("cliente_id", clienteId);
    const { data, error } = await q.order("numero", { ascending: false }).range(desde, desde + 499);
    if (error) throw error;
    resultados.push(...data.map(aPresupuesto));
    if (data.length < 500) return resultados;
  }
});

export const leerPresupuesto = cache(async (id: string): Promise<Presupuesto | null> => {
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.from("presupuestos").select(CAMPOS).eq("taller_id", tallerId).eq("id", id).maybeSingle();
  if (error) {
    // Un id que no es uuid no es un error del sistema: es un presupuesto que no existe.
    if (error.code === "22P02") return null;
    throw error;
  }
  return data ? aPresupuesto(data) : null;
});

export const leerClientes = cache(async () => {
  const { supabase, tallerId } = await sesion();
  const clientes: Cliente[] = [];
  for (let desde = 0; ; desde += 500) {
    const { data, error } = await supabase.from("clientes").select("id,nombre,contacto,origen,notas")
      .eq("taller_id", tallerId).order("id").range(desde, desde + 499);
    if (error) throw error;
    clientes.push(...data);
    if (data.length < 500) return clientes.sort((a,b) => a.nombre.localeCompare(b.nombre, "es"));
  }
});
