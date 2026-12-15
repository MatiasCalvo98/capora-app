"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exito, fallo, falloBase, type Resultado } from "@/lib/acciones";
import { sesion } from "@/lib/datos/leer";
import { aCentavos, leerNumero, leerPorcentaje } from "@/lib/numeros";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const refrescar = () => revalidatePath("/", "layout");

function leerProducto(datos: FormData) {
  const nombre = texto(datos.get("nombre"));
  const unidades = leerNumero(datos.get("unidades_por_placa"));
  const horas = leerNumero(datos.get("horas")) ?? 0;
  const minutos = leerNumero(datos.get("minutos")) ?? 0;
  const trabajo = leerNumero(datos.get("minutos_trabajo")) ?? 0;
  const reservaTexto = texto(datos.get("reserva_fallas"));
  const reserva = reservaTexto === "" ? null : leerPorcentaje(reservaTexto);
  const kwh = texto(datos.get("kwh"));
  const extra = leerNumero(datos.get("extra") || "0");
  if (extra == null || extra < 0 || (kwh && (leerNumero(kwh) ?? -1) < 0)) return { error: "Revisá el precio de la luz y los extras." } as const;
  if (!nombre) return { error: "Poné un nombre." } as const;
  if (unidades == null || unidades < 1 || !Number.isInteger(unidades)) return { error: "Las unidades por placa tienen que ser un número entero, 1 o más." } as const;
  if (horas < 0 || minutos < 0 || trabajo < 0) return { error: "Los tiempos no pueden ser negativos." } as const;
  if (reserva != null && (reserva < 0 || reserva > 1)) return { error: "La reserva por fallas va de 0% a 100%." } as const;
  return {
    fila: {
      nombre,
      descripcion: texto(datos.get("descripcion")) || null,
      impresora_id: texto(datos.get("impresora_id")) || null,
      unidades_por_placa: unidades,
      minutos_impresion: Math.round(horas * 60 + minutos),
      minutos_trabajo: Math.round(trabajo),
      reserva_fallas: reserva,
      extra_placa_centavos: aCentavos(extra),
      precio_kwh_centavos: kwh ? aCentavos(leerNumero(kwh)!) : null,
    },
  } as const;
}

export async function crearProducto(_: Resultado, datos: FormData): Promise<Resultado> {
  const r = leerProducto(datos);
  if ("error" in r) return fallo(r.error!);
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.from("productos").insert({ ...r.fila, taller_id: tallerId }).select("id").single();
  if (error) return falloBase(error);
  refrescar();
  redirect(`/catalogo/${data.id}`);
}

export async function editarProducto(id: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const r = leerProducto(datos);
  if ("error" in r) return fallo(r.error!);
  const { supabase } = await sesion();
  const { error } = await supabase.from("productos").update(r.fila).eq("id", id);
  if (error) return falloBase(error);
  refrescar();
  return exito();
}

export async function archivarProducto(id: string): Promise<Resultado> {
  const { supabase } = await sesion();
  const { error } = await supabase.from("productos").update({ activo: false }).eq("id", id);
  if (error) return falloBase(error);
  refrescar();
  redirect("/catalogo");
}

export async function agregarLinea(productoId: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const insumoId = texto(datos.get("insumo_id"));
  const cantidad = leerNumero(datos.get("cantidad"));
  if (!insumoId) return fallo("Elegí un insumo.");
  if (cantidad == null || cantidad <= 0) return fallo("Poné la cantidad por placa.");
  const { supabase } = await sesion();
  const { count } = await supabase.from("receta_lineas").select("id", { count: "exact", head: true }).eq("producto_id", productoId);
  const { error } = await supabase.from("receta_lineas").insert({ producto_id: productoId, insumo_id: insumoId, cantidad, orden: count ?? 0 });
  if (error) return falloBase(error);
  refrescar();
  return exito("Agregado a la receta.");
}

export async function cambiarCantidad(lineaId: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const cantidad = leerNumero(datos.get("cantidad"));
  if (cantidad == null || cantidad <= 0) return fallo("Cantidad inválida.");
  const { supabase } = await sesion();
  const { error } = await supabase.from("receta_lineas").update({ cantidad }).eq("id", lineaId);
  if (error) return falloBase(error);
  refrescar();
  return exito("✓");
}

export async function quitarLinea(lineaId: string): Promise<Resultado> {
  const { supabase } = await sesion();
  const { error } = await supabase.from("receta_lineas").delete().eq("id", lineaId);
  if (error) return falloBase(error);
  refrescar();
  return exito();
}

export async function guardarPrecio(productoId: string, canalId: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const precio = leerNumero(datos.get("precio"));
  const { supabase } = await sesion();
  if (precio == null || precio === 0) {
    const { error } = await supabase.from("producto_precios").delete().eq("producto_id", productoId).eq("canal_id", canalId);
    if (error) return falloBase(error);
  } else {
    if (precio < 0) return fallo("El precio no puede ser negativo.");
    const { error } = await supabase
      .from("producto_precios")
      .upsert({ producto_id: productoId, canal_id: canalId, precio_centavos: aCentavos(precio), actualizado_at: new Date().toISOString() });
    if (error) return falloBase(error);
  }
  refrescar();
  return exito("Precio guardado.");
}
