import { z } from "zod";
import { cotizar, type TallerCotizacion } from "./cotizacion";
import { aCentavos } from "./numeros";
import type { CanalVenta, Impresora, Insumo } from "./datos/tipos";

const monto = z.number().nonnegative().max(1e12);
const entero = z.int().nonnegative().max(2147483647);
const esquema = z.object({
  nombre: z.string().trim().min(1).max(200),
  impresoraId: z.uuid(),
  minutosImpresion: entero.positive(),
  minutosTrabajo: entero,
  unidadesPorPlaca: entero.positive(),
  precioKwh: monto,
  extraPlaca: monto,
  reservaFallas: z.number().min(0).max(1),
  mult: z.number().positive().max(1000),
  lineas: z.array(z.object({ insumoId: z.uuid(), cantidad: z.number().positive().lt(1e9), indice: entero.positive().nullable() })).min(1).max(500),
  costo: z.object({ impresion: monto, insumos: monto }),
  precios: z.array(z.object({ canalId: z.uuid(), precio: monto.nullable() })),
});

export function prepararProducto(entrada: unknown, taller: TallerCotizacion, impresoras: Impresora[], insumos: Insumo[], canales: CanalVenta[]) {
  const parsed = esquema.safeParse(entrada);
  if (!parsed.success) return { error: "Revisá el nombre, las cantidades, los tiempos y los importes." } as const;
  const d = parsed.data;
  if ([d.extraPlaca, d.precioKwh, d.reservaFallas * 100].some((n) => Math.abs(n * 100 - aCentavos(n)) > 1e-6))
    return { error: "Usá hasta dos decimales en los importes y porcentajes." } as const;
  const maquina = impresoras.find((i) => i.id === d.impresoraId);
  if (!maquina) return { error: "Elegí una impresora activa del taller." } as const;
  const mapa = new Map(insumos.map((i) => [i.id, i]));
  if (!d.lineas.some((l) => mapa.get(l.insumoId)?.tipo === "filamento") || d.lineas.some((l) => {
    const i = mapa.get(l.insumoId);
    return !i?.activo || i.precioUnidad == null || (i.tipo === "filamento" ? i.unidad !== "g" : l.indice != null)
      || Math.abs(l.cantidad * 1000 - Math.round(l.cantidad * 1000)) > 1e-6;
  })) return { error: "Revisá los insumos y sus precios en el taller." } as const;

  // El navegador aporta la vista previa. Los importes persistidos se calculan con los datos del servidor.
  const r = cotizar(d, d.lineas, mapa, maquina, taller, canales, d.mult);
  if (r.precios.length !== d.precios.length || r.precios.some((p) => d.precios.find((v) => v.canalId === p.canal.id)?.precio !== p.precio)
    || aCentavos(r.costo.unidad.impresion) !== aCentavos(d.costo.impresion) || aCentavos(r.costo.unidad.insumos) !== aCentavos(d.costo.insumos))
    return { error: "Cambiaron los costos o los canales. Actualizá la página y revisá la cotización." } as const;

  return { datos: {
    nombre: d.nombre, impresoraId: d.impresoraId, minutosImpresion: d.minutosImpresion, minutosTrabajo: d.minutosTrabajo,
    unidadesPorPlaca: d.unidadesPorPlaca, lineas: d.lineas, extraCentavos: aCentavos(d.extraPlaca),
    kwhCentavos: d.precioKwh === taller.precioKwh ? null : aCentavos(d.precioKwh),
    reservaFallas: Math.abs(d.reservaFallas - taller.reservaFallas) < 1e-10 ? null : d.reservaFallas,
    directoCentavos: aCentavos(r.directo),
    precios: r.precios.flatMap((p) => p.precio == null ? [] : [{ canalId: p.canal.id, centavos: aCentavos(p.precio) }]),
  } };
}
