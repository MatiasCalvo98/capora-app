"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fallo, falloBase, type Resultado } from "@/lib/acciones";
import { sesion } from "@/lib/datos/leer";
import { aCentavos } from "@/lib/numeros";

export type ProductoDesdeCalculadora = {
  nombre: string;
  impresoraId: string;
  filamentoId: string;
  gramos: number;
  minutosImpresion: number;
  minutosTrabajo: number;
  precios: { canalId: string; precio: number }[];
};

/** Crea un producto con la receta y los precios sugeridos de la calculadora. */
export async function guardarComoProducto(datos: ProductoDesdeCalculadora, _: Resultado, form: FormData): Promise<Resultado> {
  const nombre = String(form.get("nombre") ?? "").trim();
  if (!nombre) return fallo("Poné un nombre para el producto.");
  if (!(datos.gramos > 0) || !(datos.minutosImpresion > 0)) return fallo("Faltan los gramos o el tiempo de impresión.");

  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase
    .from("productos")
    .insert({
      taller_id: tallerId,
      nombre,
      impresora_id: datos.impresoraId,
      unidades_por_placa: 1,
      minutos_impresion: Math.round(datos.minutosImpresion),
      minutos_trabajo: Math.round(datos.minutosTrabajo),
    })
    .select("id")
    .single();
  if (error) return falloBase(error);

  const { error: errorLinea } = await supabase.from("receta_lineas").insert({ producto_id: data.id, insumo_id: datos.filamentoId, cantidad: datos.gramos, orden: 0 });
  if (errorLinea) return falloBase(errorLinea);

  const precios = datos.precios.filter((p) => p.precio > 0);
  if (precios.length > 0) {
    const { error: errorPrecios } = await supabase
      .from("producto_precios")
      .insert(precios.map((p) => ({ producto_id: data.id, canal_id: p.canalId, precio_centavos: aCentavos(p.precio) })));
    if (errorPrecios) return falloBase(errorPrecios);
  }

  revalidatePath("/", "layout");
  redirect(`/catalogo/${data.id}`);
}
