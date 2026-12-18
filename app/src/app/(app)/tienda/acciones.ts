"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sesion, leerCatalogo } from "@/lib/datos/leer";
import { perfil, ficha } from "@/lib/tienda";
import { optimizar } from "@/lib/datos/fotos-tienda";
import { aCentavos } from "@/lib/numeros";

const monto = z.number().int().min(0).max(100000000000);
const operacion = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("perfil"), valor: perfil }),
  z.object({ accion: z.literal("ficha"), valor: ficha }),
  z.object({
    accion: z.literal("convertir"),
    id: z.uuid(),
    precios: z.array(monto.nullable()).max(20),
    entrega: z.iso.date().nullable(),
    costo: monto,
  }),
  z.object({ accion: z.literal("cerrar"), id: z.uuid(), cerrada: z.boolean() }),
]);

async function ejecutar(d: object) {
  const { supabase, tallerId } = await sesion();
  const { data, error } = await supabase.rpc("tienda_gestion", { t: tallerId, d });
  if (error)
    return {
      error:
        (
          {
            "23505": "Ese enlace ya está en uso. Probá otro nombre.",
            P6003: "Completá los costos y la impresora de cada receta antes de confirmar el pedido.",
            P6001: "Maker permite 5 publicaciones y 2 fotos por producto. Ocultá una ficha o pasate a Pro.",
            "42501": "Revisá los permisos del taller y tu plan.",
          } as Record<string, string>
        )[error.code] ?? "No se guardó. Revisá los datos y volvé a intentar.",
    };
  return { valor: String(data) };
}
export async function subirFoto(form: FormData) {
  await sesion();
  try {
    return await ejecutar({ accion: "foto", imagen: await optimizar(form.get("foto")) });
  } catch {
    return { error: "Elegí una imagen JPG, PNG o WebP más chica." };
  }
}

export async function guardarTienda(entrada: unknown) {
  const r = operacion.safeParse(entrada);
  if (!r.success)
    return { error: "Revisá los campos, el teléfono con código de país y los precios de la promoción." };
  const v = r.data;
  let d: object = v;
  if (v.accion === "perfil") {
    const { activa, slug, ...datos } = v.valor;
    d = { accion: v.accion, slug, activa, datos };
  }
  if (v.accion === "ficha" || v.accion === "convertir") {
    const { productos } = await leerCatalogo();
    const costos = Object.fromEntries(
      productos.map(({ producto, costo }) => [
        producto.id,
        {
          impresion: aCentavos(costo.unidad.impresion),
          insumos: aCentavos(costo.unidad.insumos),
          reserva: aCentavos(costo.reserva / producto.unidadesPorPlaca),
        },
      ]),
    );
    if (v.accion === "convertir") {
      const disponibles = productos.filter(
        (p) => !p.sinPrecio.length && (p.impresora || !p.producto.minutosImpresion),
      );
      d = { ...v, costos: Object.fromEntries(disponibles.map((p) => [p.producto.id, costos[p.producto.id]])) };
    } else {
      const { id, publicada, ...datos } = v.valor;
      if (!costos[id]) return { error: "El producto ya no está disponible." };
      d = { accion: v.accion, id, publicada, datos, costo: costos[id].impresion + costos[id].insumos };
    }
  }
  const respuesta = await ejecutar(d);
  if (respuesta.valor) {
    revalidatePath("/tienda");
    if (v.accion === "convertir")
      for (const ruta of ["/pedidos", "/presupuestos", "/clientes", "/insumos", "/produccion", "/"])
        revalidatePath(ruta);
  }
  return respuesta;
}
