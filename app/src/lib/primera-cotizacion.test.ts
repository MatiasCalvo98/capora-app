import { leerBorrador, recordar, recuperar, terminarBorrador } from "./borrador-publico";
import { expect, test, vi } from "vitest";
import { estimar, florero, simularVenta } from "./primera-cotizacion";

test("la demostración descuenta antes de aplicar la comisión y reemplaza la reserva al fallar", () => {
  expect(simularVenta(false, false, false)).toEqual({ cobrado: 12500, costo: 5440, cobertura: 260, cargos: 0, ganancia: 6800, listaObjetivo: 12500 });
  expect(simularVenta(true, true, true)).toEqual({ cobrado: 11250, costo: 5440, cobertura: 4200, cargos: 1687.5, ganancia: -77.5, listaObjetivo: 21491 });
});

test("el precio elegido se aplica antes de los cargos y actualiza el objetivo de ganancia", () => {
  expect(simularVenta(false, false, false, 5000).ganancia).toBe(-700);
  expect(simularVenta(false, false, false, 5700).ganancia).toBe(0);
  expect(simularVenta(true, true, false, 10000)).toEqual({
    cobrado: 9000, cargos: 1350, costo: 5440, cobertura: 260, ganancia: 1950, listaObjetivo: 13072,
  });
});

test("la prueba pública conserva la receta de control por unidad", () => {
  const r = estimar({ ...florero, materiales: [{ gramos: "100", kilo: "18.000", indice: 1 }, { gramos: "20", kilo: "30.000", indice: 3 }],
    horas: "2", trabajo: "12", desgaste: "380", unidades: "4", extra: "400" }).resultado;
  expect(r?.costo.porUnidad).toBe(1255);
  expect(r?.directo).toBe(3595);
  expect(r?.precios[0].precio).toBe(4300);
});

test("no se cotiza una placa incompleta ni un canal inviable", () => {
  for (const cambio of [{ unidades: "0" }, { unidades: "1,5" }, { horas: "" }, { materiales: [] }, { comision: "100" }, { kwh: "-1" }])
    expect(estimar({ ...florero, ...cambio }).resultado).toBeUndefined();
});

test("el borrador conserva el costo sin aceptar precios calculados, archivos ni referencias a talleres", () => {
  const json = JSON.stringify({ entrada: { ...florero, costo: 1, archivo: "datos", tallerId: "otro" }, vence: 20 });
  const e = recuperar(json, 19);
  expect(e).toEqual(florero);
  expect(estimar(e!).resultado?.costo.porUnidad).toBe(5700);
  expect(recuperar(json, 20)).toBeNull();
});

test("ignora borradores inválidos y entradas sin precio", () => {
  for (const texto of ["{", null, "[]", JSON.stringify({ entrada: { ...florero, materiales: [] }, vence: 999 })])
    expect(recuperar(texto, 1)).toBeNull();
});

test("al completar una receta se respeta la nueva versión abierta en otra pestaña", () => {
  const almacen = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => almacen.get(k) ?? null,
    setItem: (k: string, v: string) => almacen.set(k, v),
    removeItem: (k: string) => almacen.delete(k),
  });
  try {
    expect(recordar(florero)).toBe(true);
    const anterior = leerBorrador()!;
    const nueva = { ...florero, nombre: "Otra pieza" };
    expect(recordar(nueva)).toBe(true);
    terminarBorrador(anterior);
    expect(leerBorrador()).toEqual(nueva);
    terminarBorrador(leerBorrador()!);
    expect(leerBorrador()).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});
