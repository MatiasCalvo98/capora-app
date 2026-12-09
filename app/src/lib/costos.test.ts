import { describe, expect, it } from "vitest";
import { costoReceta, estadoMargen, gananciaPorHora, margenCanal, precioSugerido, type Canal, type Receta } from "./costos";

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

describe("costoReceta", () => {
  it("suma las líneas, agrega la reserva por fallas y divide por placa", () => {
    const r = costoReceta(soporte);
    expect(Math.round(r.totalPlaca)).toBe(8600);
    expect(Math.round(r.porUnidad)).toBe(2150);
  });
  it("rechaza una placa sin unidades", () => {
    expect(() => costoReceta({ ...soporte, unidadesPorPlaca: 0 })).toThrow();
  });
});

describe("margenCanal", () => {
  it("descuenta comisión, cargo fijo, IIBB y costo", () => {
    const m = margenCanal(6900, 2150, ml);
    expect(Math.round(m.ganancia)).toBe(2374);
    expect(Math.round(m.margen * 100)).toBe(34);
  });
});

describe("estadoMargen", () => {
  it("usa 30% y 15% como umbrales", () => {
    expect(estadoMargen(0.34)).toBe("rinde");
    expect(estadoMargen(0.3)).toBe("rinde");
    expect(estadoMargen(0.29)).toBe("justo");
    expect(estadoMargen(0.15)).toBe("justo");
    expect(estadoMargen(-0.04)).toBe("norinde");
  });
});

describe("precioSugerido", () => {
  it("llega al margen objetivo y redondea a $100", () => {
    const p = precioSugerido(7900, ml);
    expect(p % 100).toBe(0);
    expect(margenCanal(p, 7900, ml).margen).toBeGreaterThanOrEqual(0.3);
    expect(margenCanal(p - 100, 7900, ml).margen).toBeLessThan(0.3);
  });
});

describe("gananciaPorHora", () => {
  it("reparte la ganancia de la placa por las horas de impresora", () => {
    expect(Math.round(gananciaPorHora(2373.5, 4, 200))).toBe(2848);
  });
});
