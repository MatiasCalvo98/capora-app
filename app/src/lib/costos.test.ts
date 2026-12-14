import { describe, expect, it } from "vitest";
import {
  costoReceta,
  estadoMultiplicador,
  gananciaPorHora,
  margenDeMultiplicador,
  multiplicadorDeMargen,
  multiplicadorReal,
  netoCanal,
  precioDirecto,
  precioSugerido,
  type Canal,
  type Receta,
} from "./costos";

const soporte: Receta = {
  unidadesPorPlaca: 4,
  reservaFallas: 0.05,
  lineas: [
    { concepto: "filamento", nombre: "PLA negro mate", cantidad: 96, precioUnitario: 18900 / 1000 },
    { concepto: "filamento", nombre: "PETG transparente", cantidad: 32, precioUnitario: 21500 / 1000 },
    { concepto: "impresora", nombre: "Bambu Lab A1", cantidad: 200, precioUnitario: 420 / 60 },
    { concepto: "tiempo", nombre: "Lijado y armado", cantidad: 20, precioUnitario: 6000 / 60 },
    { concepto: "insumo", nombre: "Imanes 10 mm", cantidad: 8, precioUnitario: 156 },
    { concepto: "packaging", nombre: "Caja kraft", cantidad: 4, precioUnitario: 260 },
  ],
};
const ml: Canal = { nombre: "Mercado Libre", comisionPct: 0.15, cargoFijo: 1100, iibbPct: 0.035 };
const directa: Canal = { nombre: "Venta directa", comisionPct: 0, cargoFijo: 0, iibbPct: 0 };

describe("costoReceta", () => {
  it("aplica el margen de error solo a la impresión y separa los insumos", () => {
    const r = costoReceta(soporte);
    expect(r.subtotalImpresion).toBeCloseTo(5902.4);
    expect(r.reserva).toBeCloseTo(295.12);
    expect(r.insumos).toBeCloseTo(2288);
    expect(r.totalPlaca).toBeCloseTo(8485.52);
    expect(r.unidad.impresion).toBeCloseTo(1549.38);
    expect(r.unidad.insumos).toBeCloseTo(572);
  });
  it("rechaza una placa sin unidades", () => {
    expect(() => costoReceta({ ...soporte, unidadesPorPlaca: 0 })).toThrow();
  });
});

describe("la calculadora de referencia", () => {
  // PLA a $25.000/kg, 38 g, 2 h 40 min en una A1 (95 W), kWh $160, repuestos $200.000 ÷ 4.320 h, error 5%, ×4.
  const minutos = 160;
  const receta: Receta = {
    unidadesPorPlaca: 1,
    reservaFallas: 0.05,
    lineas: [
      { concepto: "filamento", nombre: "PLA", cantidad: 38, precioUnitario: 25 },
      { concepto: "impresora", nombre: "A1", cantidad: minutos, precioUnitario: (200000 / 4320 + (95 / 1000) * 160) / 60 },
    ],
  };
  it("da el mismo costo total ($1.169,69) y el mismo precio a ×4 ($4.678,76)", () => {
    const c = costoReceta(receta);
    expect(c.totalPlaca).toBeCloseTo(1169.69, 1);
    expect(precioDirecto(c.unidad, 4)).toBeCloseTo(4678.76, 1);
  });
});

describe("precios por canal", () => {
  const c = costoReceta(soporte).unidad;
  it("en venta directa el sugerido es costo × multiplicador + insumos con 30%", () => {
    expect(precioSugerido(c, directa, 3, 1)).toBe(Math.ceil(1549.38 * 3 + 572 * 1.3));
  });
  it("en Mercado Libre agrega las comisiones para que quede lo mismo", () => {
    const p = precioSugerido(c, ml, 3);
    expect(p % 100).toBe(0);
    expect(netoCanal(p, ml).neto).toBeGreaterThanOrEqual(precioDirecto(c, 3));
    expect(netoCanal(p - 100, ml).neto).toBeLessThan(precioDirecto(c, 3));
    expect(multiplicadorReal(p, c, ml)).toBeGreaterThanOrEqual(3);
  });
  it("clasifica por multiplicador", () => {
    expect(estadoMultiplicador(3.2, 3, 2)).toBe("rinde");
    expect(estadoMultiplicador(2.98, 3, 2)).toBe("rinde");
    expect(estadoMultiplicador(2.5, 3, 2)).toBe("justo");
    expect(estadoMultiplicador(1.4, 3, 2)).toBe("norinde");
  });
  it("convierte multiplicador y margen guardado", () => {
    expect(multiplicadorDeMargen(margenDeMultiplicador(3))).toBeCloseTo(3);
    expect(margenDeMultiplicador(2)).toBe(0.5);
  });
});

describe("gananciaPorHora", () => {
  it("reparte la ganancia de la placa por las horas de impresora", () => {
    expect(Math.round(gananciaPorHora(2373.5, 4, 200))).toBe(2848);
  });
});
