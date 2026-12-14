"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exito, fallo, falloBase, type Resultado } from "@/lib/acciones";
import { sesion } from "@/lib/datos/leer";
import { aCentavos, leerNumero } from "@/lib/numeros";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const TIPOS = ["filamento", "insumo", "packaging"] as const;
const UNIDADES = ["g", "u", "ml"] as const;

function leerDatos(datos: FormData) {
  const tipo = texto(datos.get("tipo")) as (typeof TIPOS)[number];
  const unidad = texto(datos.get("unidad")) as (typeof UNIDADES)[number];
  const nombre = texto(datos.get("nombre"));
  const presentacion = leerNumero(datos.get("presentacion"));
  const color = texto(datos.get("color_hex"));
  if (!TIPOS.includes(tipo)) return { error: "Elegí el tipo." } as const;
  if (!UNIDADES.includes(unidad)) return { error: "Elegí la unidad." } as const;
  if (!nombre) return { error: "Poné un nombre." } as const;
  if (presentacion == null || presentacion <= 0) return { error: "La presentación tiene que ser mayor que cero (por ejemplo, 1000 g)." } as const;
  return {
    fila: {
      tipo,
      unidad,
      nombre,
      presentacion,
      material: texto(datos.get("material")) || null,
      color_hex: /^#[0-9A-Fa-f]{6}$/.test(color) && tipo === "filamento" ? color : null,
    },
  } as const;
}

export async function crearInsumo(_: Resultado, datos: FormData): Promise<Resultado> {
  const r = leerDatos(datos);
  if ("error" in r) return fallo(r.error!);
  const precio = leerNumero(datos.get("precio"));
  if (precio == null || precio < 0) return fallo("Poné el precio que pagaste por la presentación.");

  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.from("insumos").insert({ ...r.fila, taller_id: tallerId }).select("id").single();
  if (error) return falloBase(error);
  const { error: errorPrecio } = await supabase
    .from("insumo_precios")
    .insert({ insumo_id: data.id, precio_presentacion_centavos: aCentavos(precio), fuente: texto(datos.get("fuente")) || null });
  if (errorPrecio) return falloBase(errorPrecio);

  revalidatePath("/", "layout");
  if (datos.get("otro") === "1") return exito(`${r.fila.nombre} agregado. Podés cargar otro.`);
  redirect("/insumos");
}

export async function editarInsumo(id: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const r = leerDatos(datos);
  if ("error" in r) return fallo(r.error!);
  const { supabase } = await sesion();
  const { error } = await supabase.from("insumos").update(r.fila).eq("id", id);
  if (error) return falloBase(error);
  revalidatePath("/", "layout");
  return exito();
}

export async function cargarPrecio(id: string, _: Resultado, datos: FormData): Promise<Resultado> {
  const precio = leerNumero(datos.get("precio"));
  if (precio == null || precio < 0) return fallo("Poné el precio nuevo.");
  const { supabase } = await sesion();
  const { error } = await supabase
    .from("insumo_precios")
    .insert({ insumo_id: id, precio_presentacion_centavos: aCentavos(precio), fuente: texto(datos.get("fuente")) || null });
  if (error) return falloBase(error);
  revalidatePath("/", "layout");
  return exito("Precio cargado. El catálogo ya está recalculado.");
}

export async function archivarInsumo(id: string): Promise<Resultado> {
  const { supabase } = await sesion();
  const { error } = await supabase.from("insumos").update({ activo: false }).eq("id", id);
  if (error) return falloBase(error);
  revalidatePath("/", "layout");
  redirect("/insumos");
}
