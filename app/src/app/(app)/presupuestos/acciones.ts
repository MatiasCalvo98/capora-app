"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exito, fallo, falloBase, type Resultado } from "@/lib/acciones";
import { esDirecto, precioVenta } from "@/lib/costos";
import { VENTA_DIRECTA } from "@/lib/presupuesto";
import { leerItemCalculadora, precioItem } from "@/lib/item-calculadora";
import { leerCanales, leerCatalogo, sesion } from "@/lib/datos/leer";
import type { EstadoPresupuesto } from "@/lib/datos/tipos";
import { aCentavos, leerNumero, leerPorcentaje } from "@/lib/numeros";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const refrescar = () => revalidatePath("/", "layout");
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

type Supa = Awaited<ReturnType<typeof sesion>>["supabase"];

/** Busca el cliente por nombre (sin distinguir mayúsculas) o lo crea. */
async function clienteId(supabase: Supa, tallerId: string, nombre: string, contacto: string | null) {
  if (!nombre) return null;
  const { data: existente } = await supabase.from("clientes").select("id, contacto").eq("taller_id", tallerId).ilike("nombre", nombre).limit(1).maybeSingle();
  if (existente) {
    if (contacto && contacto !== existente.contacto) await supabase.from("clientes").update({ contacto }).eq("id", existente.id);
    return existente.id as string;
  }
  const { data, error } = await supabase.from("clientes").insert({ taller_id: tallerId, nombre, contacto }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

function leerDatos(datos: FormData) {
  const descuento = texto(datos.get("descuento")) === "" ? 0 : leerPorcentaje(datos.get("descuento"));
  const sena = texto(datos.get("sena")) === "" ? 0 : leerPorcentaje(datos.get("sena"));
  const valido = texto(datos.get("valido_hasta"));
  if (descuento == null || descuento < 0 || descuento >= 1) return { error: "El descuento va de 0% a 99%." } as const;
  if (sena == null || sena < 0 || sena > 1) return { error: "La seña va de 0% a 100%." } as const;
  if (valido && !FECHA.test(valido)) return { error: "Revisá la fecha de validez." } as const;
  return {
    cliente: texto(datos.get("cliente")),
    contacto: texto(datos.get("contacto")) || null,
    fila: {
      canal_id: texto(datos.get("canal_id")) || null,
      valido_hasta: valido || null,
      descuento_pct: descuento,
      sena_pct: sena,
      notas: texto(datos.get("notas")) || null,
    },
  } as const;
}

export async function crearPresupuesto(_: Resultado, datos: FormData): Promise<Resultado> {
  const r = leerDatos(datos);
  if ("error" in r) return fallo(r.error!);
  const { supabase, tallerId } = await sesion();

  const canales = await leerCanales();
  if (r.fila.canal_id && !canales.some((c) => c.id === r.fila.canal_id && c.comisionPct + c.iibbPct < 1)) return fallo("Revisá el canal elegido.");
  let item = null;
  if (datos.has("item_descripcion")) {
    const d = leerItemCalculadora({
      descripcion: datos.get("item_descripcion"), cantidad: datos.get("item_cantidad"), mult: datos.get("item_mult"),
      impresion: datos.get("item_impresion"), insumos: datos.get("item_insumos"), canal: r.fila.canal_id ?? "",
    });
    const precio = d && precioItem(d, canales);
    if (!d || !precio || precio !== Number(datos.get("item_precio"))) return fallo("Cambió la cotización. Revisá el precio, la cantidad y el canal.");
    item = { descripcion: d.descripcion, cantidad: d.cantidad, precio: aCentavos(precio),
      impresion: aCentavos(d.impresion), insumos: aCentavos(d.insumos) };
  }
  const { data: id, error } = await supabase.rpc("crear_presupuesto", {
    p_taller: tallerId, p_datos: { ...r.fila, cliente: r.cliente, contacto: r.contacto, item },
  });
  if (error || !id) return falloBase(error);
  refrescar();
  redirect(`/presupuestos/${id}`);
}

export async function editarPresupuesto(id: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const r = leerDatos(datos);
  if ("error" in r) return fallo(r.error!);
  const { supabase, tallerId } = await sesion();
  try {
    const cliente = await clienteId(supabase, tallerId, r.cliente, r.contacto);
    const { error } = await supabase.from("presupuestos").update({ ...r.fila, cliente_id: cliente }).eq("id", id);
    if (error) return falloBase(error);
  } catch (e) {
    return falloBase(e as { code?: string });
  }
  refrescar();
  return exito();
}

const ESTADOS: EstadoPresupuesto[] = ["borrador", "enviado", "aceptado", "rechazado", "vencido"];

export async function cambiarEstado(id: string, estado: EstadoPresupuesto): Promise<Resultado> {
  if (!ESTADOS.includes(estado)) return fallo("Estado desconocido.");
  const { supabase } = await sesion();
  const { error } = await supabase.from("presupuestos").update({ estado }).eq("id", id);
  if (error) return falloBase(error);
  refrescar();
  return exito();
}

export async function borrarPresupuesto(id: string): Promise<Resultado> {
  const { supabase } = await sesion();
  const { error } = await supabase.from("presupuestos").delete().eq("id", id);
  if (error) return falloBase(error);
  refrescar();
  redirect("/presupuestos");
}

async function siguienteOrden(supabase: Supa, presupuestoId: string) {
  const { data } = await supabase.from("presupuesto_items").select("orden").eq("presupuesto_id", presupuestoId).order("orden", { ascending: false }).limit(1);
  return (data?.[0]?.orden ?? -1) + 1;
}

/** Agrega un producto del catálogo con su precio del canal del presupuesto (o el sugerido) y su costo de hoy. */
export async function agregarProducto(presupuestoId: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const productoId = texto(datos.get("producto_id"));
  const cantidad = leerNumero(datos.get("cantidad")) ?? 1;
  if (!productoId) return fallo("Elegí un producto.");
  if (!(cantidad > 0)) return fallo("La cantidad tiene que ser mayor a cero.");

  const { supabase, tallerId } = await sesion();
  const [{ data: presupuesto, error }, catalogo] = await Promise.all([
    supabase.from("presupuestos").select("canal_id, canal_historico").eq("taller_id", tallerId).eq("id", presupuestoId).single(),
    leerCatalogo(),
  ]);
  if (error) return falloBase(error);
  const p = catalogo.productos.find((x) => x.producto.id === productoId);
  if (!p) return fallo("Ese producto ya no está en el catálogo.");

  if (p.sinPrecio.length || (!p.impresora && p.producto.minutosImpresion > 0)) return fallo("Completá los costos de la receta en el catálogo.");
  const enCanal = p.canales.find((c) => presupuesto.canal_id ? c.canal.id === presupuesto.canal_id : esDirecto(c.canal));
  const canal = presupuesto.canal_historico ?? enCanal?.canal ?? (presupuesto.canal_id ? null : VENTA_DIRECTA);
  if (!canal || canal.comisionPct + canal.iibbPct >= 1) return fallo("Revisá el canal del presupuesto.");
  const precio = enCanal?.precio ?? (esDirecto(canal) ? p.producto.precioDirecto : null)
    ?? precioVenta(p.costo.unidad, canal, catalogo.taller.multObjetivo);

  const { error: errorItem } = await supabase.from("presupuesto_items").insert({
    presupuesto_id: presupuestoId,
    producto_id: productoId,
    descripcion: p.producto.nombre,
    cantidad,
    precio_unitario_centavos: aCentavos(precio),
    costo_unitario_centavos: aCentavos(p.costo.unidad.impresion + p.costo.unidad.insumos),
    costo_impresion_centavos: aCentavos(p.costo.unidad.impresion),
    costo_insumos_centavos: aCentavos(p.costo.unidad.insumos),
    orden: await siguienteOrden(supabase, presupuestoId),
  });
  if (errorItem) return falloBase(errorItem);
  refrescar();
  return exito("Agregado.");
}

/** Ítem a medida: un trabajo por encargo, un diseño, un envío. */
export async function agregarItemMedida(presupuestoId: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const descripcion = texto(datos.get("descripcion"));
  const cantidad = leerNumero(datos.get("cantidad")) ?? 1;
  const precio = leerNumero(datos.get("precio"));
  const costo = texto(datos.get("costo")) === "" ? 0 : leerNumero(datos.get("costo"));
  if (!descripcion) return fallo("Escribí qué es.");
  if (!(cantidad > 0)) return fallo("La cantidad tiene que ser mayor a cero.");
  if (precio == null || precio < 0) return fallo("Revisá el precio.");
  if (costo == null || costo < 0) return fallo("Revisá el costo.");

  const { supabase } = await sesion();
  const { error } = await supabase.from("presupuesto_items").insert({
    presupuesto_id: presupuestoId,
    descripcion,
    cantidad,
    precio_unitario_centavos: aCentavos(precio),
    costo_unitario_centavos: aCentavos(costo),
    // Un costo a medida se toma como costo de impresión: el multiplicador se calcula sobre él.
    costo_impresion_centavos: aCentavos(costo),
    costo_insumos_centavos: 0,
    orden: await siguienteOrden(supabase, presupuestoId),
  });
  if (error) return falloBase(error);
  refrescar();
  return exito("Agregado.");
}

export async function editarItem(itemId: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const cambios: Record<string, unknown> = {};
  if (datos.has("cantidad")) {
    const cantidad = leerNumero(datos.get("cantidad"));
    if (cantidad == null || cantidad <= 0) return fallo("La cantidad tiene que ser mayor a cero.");
    cambios.cantidad = cantidad;
  }
  if (datos.has("precio")) {
    const precio = leerNumero(datos.get("precio"));
    if (precio == null || precio < 0) return fallo("Revisá el precio.");
    cambios.precio_unitario_centavos = aCentavos(precio);
  }
  if (datos.has("descripcion")) {
    const descripcion = texto(datos.get("descripcion"));
    if (!descripcion) return fallo("Escribí qué es.");
    cambios.descripcion = descripcion;
  }
  const { supabase } = await sesion();
  const { error } = await supabase.from("presupuesto_items").update(cambios).eq("id", itemId);
  if (error) return falloBase(error);
  refrescar();
  return exito();
}

export async function quitarItem(itemId: string): Promise<Resultado> {
  const { supabase } = await sesion();
  const { error } = await supabase.from("presupuesto_items").delete().eq("id", itemId);
  if (error) return falloBase(error);
  refrescar();
  return exito();
}
