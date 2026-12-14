import { describe, expect, it } from "vitest";
import { leerNumero, leerPorcentaje, pctParaCampo } from "./numeros";

describe("leerNumero", () => {
  it("entiende miles con punto y decimales con coma", () => {
    expect(leerNumero("18.900")).toBe(18900);
    expect(leerNumero("1.250.000")).toBe(1250000);
    expect(leerNumero("18900,50")).toBe(18900.5);
    expect(leerNumero("1.100,75")).toBe(1100.75);
    expect(leerNumero("$ 2.150")).toBe(2150);
  });
  it("acepta punto decimal cuando no parece separador de miles", () => {
    expect(leerNumero("18.9")).toBe(18.9);
    expect(leerNumero("0.5")).toBe(0.5);
  });
  it("devuelve null si no hay número", () => {
    expect(leerNumero("")).toBeNull();
    expect(leerNumero("abc")).toBeNull();
    expect(leerNumero(null)).toBeNull();
  });
});

describe("porcentajes", () => {
  it("convierte de y hacia el campo", () => {
    expect(leerPorcentaje("15")).toBe(0.15);
    expect(leerPorcentaje("3,5%")).toBeCloseTo(0.035);
    expect(pctParaCampo(0.035)).toBe("3,5");
    expect(pctParaCampo(0.3)).toBe("30");
  });
});
