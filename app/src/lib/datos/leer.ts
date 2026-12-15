import { cache } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { aPesos } from "@/lib/numeros";
import { analizarProducto } from "@/lib/calculo-producto";
import { multiplicadorDeMargen } from "@/lib/costos";
import type { CanalVenta, Impresora, Insumo, LineaProducto, PrecioProducto, Producto, Taller } from "./tipos";

/* eslint-disable @typescript-eslint/no-explicit-any -- filas crudas de Supabase, se convierten acá */

/** Cliente de Supabase, usuario y taller del pedido actual. Sin sesión, manda a /ingresar. */
export const sesion = cache(async () => {
  // Todo lo que sigue es por pedido (sesión, hora actual dentro de Supabase): no va en el HTML estático.
  await io();
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/ingresar");
  const { data: miembro, error } = await supabase
    .from("taller_miembros")
    .select("taller_id")
    .eq("user_id", data.user.id)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!miembro) throw new Error("Tu usuario no tiene un taller asociado.");
  return { supabase, usuario: data.user, tallerId: miembro.taller_id as string };
});

export const leerTaller = cache(async (): Promise<Taller> => {
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.from("talleres").select("*").eq("id", tallerId).single();
  if (error) throw error;
  return {
    id: data.id,
    nombre: data.nombre,
    multObjetivo: multiplicadorDeMargen(Number(data.margen_objetivo)),
    multMinimo: multiplicadorDeMargen(Number(data.margen_piso)),
    precioKwh: aPesos(data.precio_kwh_centavos),
    horaTrabajo: aPesos(data.hora_trabajo_centavos),
    reservaFallas: Number(data.reserva_fallas),
    // Antes de correr la migración de planes estas columnas no existen.
    plan: data.plan === "pro" ? "pro" : "gratis",
    contacto: data.contacto ?? null,
    logoPath: data.logo_path ?? null,
  };
});

export const leerImpresoras = cache(async (): Promise<Impresora[]> => {
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.from("impresoras").select("*").eq("taller_id", tallerId).eq("activa", true).order("created_at");
  if (error) throw error;
  return (data ?? []).map((f: any) => ({
    id: f.id,
    nombre: f.nombre,
    modelo: f.modelo,
    amortizacionHora: aPesos(f.amortizacion_hora_centavos),
    consumoWatts: Number(f.consumo_watts),
  }));
});

export const leerCanales = cache(async (): Promise<CanalVenta[]> => {
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.from("canales").select("*").eq("taller_id", tallerId).eq("activo", true).order("created_at");
  if (error) throw error;
  return (data ?? []).map((f: any) => ({
    id: f.id,
    nombre: f.nombre,
    comisionPct: Number(f.comision_pct),
    cargoFijo: aPesos(f.cargo_fijo_centavos),
    iibbPct: Number(f.iibb_pct),
  }));
});

export const leerInsumos = cache(async (incluirArchivados = false): Promise<Insumo[]> => {
  const { supabase, tallerId } = await sesion();
  let consulta = supabase.from("insumos").select("*, insumo_precios(id, precio_presentacion_centavos, vigente_desde, fuente)").eq("taller_id", tallerId);
  if (!incluirArchivados) consulta = consulta.eq("activo", true);
  const { data, error } = await consulta.order("nombre");
  if (error) throw error;
  return (data ?? []).map((f: any) => {
    const precios = [...(f.insumo_precios ?? [])]
      .sort((a: any, b: any) => (a.vigente_desde < b.vigente_desde ? 1 : -1))
      .map((p: any) => ({ id: p.id, precioPresentacion: aPesos(p.precio_presentacion_centavos), vigenteDesde: p.vigente_desde, fuente: p.fuente }));
    const presentacion = Number(f.presentacion);
    const [hoy, antes] = precios;
    return {
      id: f.id,
      tipo: f.tipo,
      nombre: f.nombre,
      material: f.material,
      colorHex: f.color_hex,
      unidad: f.unidad,
      presentacion,
      activo: f.activo,
      precios,
      precioUnidad: hoy ? hoy.precioPresentacion / presentacion : null,
      variacion: hoy && antes && antes.precioPresentacion > 0 ? hoy.precioPresentacion / antes.precioPresentacion - 1 : null,
    };
  });
});

const aProducto = (f: any): Producto => ({
  id: f.id,
  nombre: f.nombre,
  descripcion: f.descripcion,
  impresoraId: f.impresora_id,
  unidadesPorPlaca: Number(f.unidades_por_placa),
  minutosImpresion: Number(f.minutos_impresion),
  minutosTrabajo: Number(f.minutos_trabajo),
  reservaFallas: f.reserva_fallas == null ? null : Number(f.reserva_fallas),
  extraPlaca: aPesos(f.extra_placa_centavos),
  precioKwh: f.precio_kwh_centavos == null ? null : aPesos(f.precio_kwh_centavos),
  precioDirecto: f.directo_centavos == null ? null : aPesos(f.directo_centavos),
  activo: f.activo,
});

/** Productos activos con sus líneas de receta y precios por canal. */
export const leerProductos = cache(async () => {
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase
    .from("productos")
    .select("*, receta_lineas(*), producto_precios(producto_id, canal_id, precio_centavos)")
    .eq("taller_id", tallerId)
    .eq("activo", true)
    .order("nombre");
  if (error) throw error;
  return (data ?? []).map((f: any) => ({
    producto: aProducto(f),
    lineas: (f.receta_lineas ?? [])
      .map((l: any): LineaProducto => ({ id: l.id, productoId: l.producto_id, insumoId: l.insumo_id, cantidad: Number(l.cantidad), orden: l.orden, indiceFilamento: l.indice_filamento }))
      .sort((a: LineaProducto, b: LineaProducto) => a.orden - b.orden),
    precios: (f.producto_precios ?? []).map((p: any): PrecioProducto => ({ productoId: p.producto_id, canalId: p.canal_id, precio: aPesos(p.precio_centavos) })),
  }));
});

export type ProductoCompleto = Awaited<ReturnType<typeof leerProductos>>[number];

export async function leerProducto(id: string) {
  const productos = await leerProductos();
  return productos.find((p) => p.producto.id === id) ?? null;
}

/** Próximos pedidos sin entregar. */
export const leerProximosPedidos = cache(async () => {
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase
    .from("pedidos")
    .select("id, entrega_fecha, total_centavos, cobrado_centavos, estado, clientes(nombre)")
    .eq("taller_id", tallerId)
    .in("estado", ["por_imprimir", "imprimiendo", "para_entregar"])
    .order("entrega_fecha", { ascending: true, nullsFirst: false })
    .limit(4);
  if (error) throw error;
  return (data ?? []).map((f: any) => ({
    id: f.id as string,
    fecha: f.entrega_fecha as string | null,
    cliente: (f.clientes?.nombre as string | undefined) ?? "Sin cliente",
    falta: aPesos(f.total_centavos) - aPesos(f.cobrado_centavos),
  }));
});

/** Productos con costo y margen calculados con los precios de hoy. */
export const leerCatalogo = cache(async () => {
  const [taller, impresoras, canales, insumos, productos] = await Promise.all([leerTaller(), leerImpresoras(), leerCanales(), leerInsumos(true), leerProductos()]);
  const mapaInsumos = new Map(insumos.map((i) => [i.id, i]));
  const contexto = { insumos: mapaInsumos, impresoras, canales, taller };
  return { taller, impresoras, canales, insumos: insumos.filter((i) => i.activo), productos: productos.map((p) => analizarProducto(p, contexto)) };
});
