import { z } from "zod";
import type { CanalVenta } from "./datos/tipos";
import { precioVenta } from "./costos";
import { VENTA_DIRECTA } from "./presupuesto";

const numero = z.string().regex(/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i).transform(Number).pipe(z.number().nonnegative().max(1e12));
const esquema = z.object({
  descripcion: z.string().trim().min(1).max(200),
  cantidad: numero.pipe(z.int().positive().lt(1e9)),
  mult: numero.pipe(z.number().positive().max(1000)),
  impresion: numero,
  insumos: numero,
  canal: z.union([z.literal(""), z.uuid()]),
});
export type ItemDesdeCalculadora = z.infer<typeof esquema>;

export function leerItemCalculadora(entrada: unknown) {
  return esquema.safeParse(entrada).data ?? null;
}

export function precioItem(item: ItemDesdeCalculadora, canales: CanalVenta[]) {
  const canal = item.canal ? canales.find((c) => c.id === item.canal) : VENTA_DIRECTA;
  if (!canal || canal.comisionPct + canal.iibbPct >= 1) return null;
  const precio = precioVenta(item, canal, item.mult);
  return precio > 0 && Number.isSafeInteger(Math.round(precio * 100)) ? precio : null;
}
