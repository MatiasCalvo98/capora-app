import { describe, expect, it } from "vitest";
import { analizarProducto, costoHoraImpresora } from "./calculo-producto";
import type { CanalVenta, Impresora, Insumo, Taller } from "./datos/tipos";

const taller: Taller = { id: "t", nombre: "Taller", multObjetivo: 3, multMinimo: 2, precioKwh: 100, horaTrabajo: 6000, reservaFallas: 0.05, plan: "gratis", contacto: null, logoPath: null };
const impresora: Impresora = { id: "a1", nombre: "A1", modelo: "Bambu Lab A1", amortizacionHora: 410, consumoWatts: 100 };
const insumo = (id: string, tipo: Insumo["tipo"], presentacion: number, precio: number | null): Insumo => ({
  id,
  tipo,
  nombre: id,
  material: null,
  colorHex: null,
  unidad: tipo === "filamento" ? "g" : "u",
  presentacion,
  activo: true,
  precios: [],
  precioUnidad: precio == null ? null : precio / presentacion,
  variacion: null,
});
const insumos = new Map([
  ["pla", insumo("pla", "filamento", 1000, 18900)],
  ["petg", insumo("petg", "filamento", 1000, 21500)],
  ["iman", insumo("iman", "insumo", 50, 7800)],
  ["caja", insumo("caja", "packaging", 25, 6500)],
  ["nuevo", insumo("nuevo", "insumo", 10, null)],
]);
const ml: CanalVenta = { id: "ml", nombre: "Mercado Libre", comisionPct: 0.15, cargoFijo: 1100, iibbPct: 0.035 };

const soporte = {
  producto: { id: "p", nombre: "Soporte", descripcion: null, impresoraId: "a1", unidadesPorPlaca: 4, minutosImpresion: 200, minutosTrabajo: 20, reservaFallas: null, activo: true },
  lineas: [
    { id: "1", productoId: "p", insumoId: "pla", cantidad: 96, orden: 0 },
    { id: "2", productoId: "p", insumoId: "petg", cantidad: 32, orden: 1 },
    { id: "3", productoId: "p", insumoId: "iman", cantidad: 8, orden: 2 },
    { id: "4", productoId: "p", insumoId: "caja", cantidad: 4, orden: 3 },
  ],
  precios: [{ productoId: "p", canalId: "ml", precio: 6900 }],
};

describe("analizarProducto", () => {
  it("suma desgaste y luz en el costo por hora de la impresora", () => {
    expect(costoHoraImpresora(impresora, 100)).toBe(420);
  });

  it("arma la receta con impresora, trabajo e insumos y da el costo de referencia", () => {
    const r = analizarProducto(soporte, { insumos, impresoras: [impresora], canales: [ml], taller });
    expect(r.costo.totalPlaca).toBeCloseTo(8485.52, 1);
    expect(r.costo.unidad.insumos).toBeCloseTo(572);
    // $6.900 en ML: neto 6900 × 0,815 − 1100 = 4523,5; menos insumos con recargo (743,6) = 3779,9 ÷ 1549,38 ≈ ×2,44
    expect(r.canales[0].multiplicador).toBeCloseTo(2.44, 2);
    expect(r.canales[0].estado).toBe("justo");
    expect(r.canales[0].sugerido).toBeGreaterThan(6900);
  });

  it("avisa los insumos sin precio y no rompe sin impresora ni precio de canal", () => {
    const r = analizarProducto(
      { ...soporte, producto: { ...soporte.producto, impresoraId: null }, lineas: [...soporte.lineas, { id: "5", productoId: "p", insumoId: "nuevo", cantidad: 1, orden: 4 }], precios: [] },
      { insumos, impresoras: [impresora], canales: [ml], taller },
    );
    expect(r.sinPrecio).toEqual(["nuevo"]);
    expect(r.canales[0].precio).toBeNull();
    expect(r.canales[0].sugerido).toBeGreaterThan(0);
  });
});
