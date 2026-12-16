import { describe, expect, it } from "vitest";
import { avance, planificar, estimarCosto, vigente, tandasPendientes, usoMaquina } from "./produccion";

describe("Producción", () => {
  it("mantiene el uso de una cancelación y excluye pruebas descartadas, sin inflar la tasa de fallas", () => {
    const p = {
      estado: "Cancelada",
      segundos: 120,
      watts: 150,
      gramos: 3,
      excluida: false,
      unidades: 2,
      porcentaje: 2,
    };
    expect(usoMaquina([p])).toMatchObject({
      canceladas: 1,
      fallas: 0,
      tasa: null,
      segundos: 120,
      gramos: 3,
      energia: 0.005,
    });
    expect(
      usoMaquina([
        p,
        { ...p, excluida: true },
        { ...p, estado: "Falló la impresión" },
        { ...p, estado: "Finalizada" },
        { ...p, estado: "Interrumpida" },
      ]),
    ).toMatchObject({
      exitos: 1,
      fallas: 1,
      canceladas: 1,
      interrumpidas: 1,
      tasa: 50,
      segundos: 480,
      gramos: 12,
    });
    expect(avance([p], 20)).toEqual({ terminadas: 0, enCurso: 0, porcentaje: 0, pendientes: 20 });
  });
  it("conserva las tandas independientes y retira las de pedidos cerrados de toda la cola", () => {
    const cola = [null, "a", "b", "c", "d"].map((pedido_id) => ({ pedido_id }));
    const pedidos = [
      { id: "a", estado: "cancelado" },
      { id: "b", estado: "imprimiendo" },
      { id: "c", estado: "por_imprimir" },
      { id: "d", estado: "entregado" },
    ];
    expect(tandasPendientes(cola, pedidos).map((t) => t.pedido_id)).toEqual([null, "b", "c"]);
  });
  it("pondera cantidades y no cuenta fallas ni reintentos dos veces", () => {
    const placa = { estado: "Finalizada", unidades: 20, porcentaje: 100 };
    expect(
      avance(
        [
          placa,
          placa,
          { ...placa, estado: "Imprimiendo", porcentaje: 65 },
          { ...placa, estado: "En pausa", porcentaje: 35 },
          { ...placa, estado: "Falló la impresión" },
        ],
        100,
      ),
    ).toEqual({ terminadas: 40, enCurso: 40, porcentaje: 60, pendientes: 20 });
    expect(avance([placa], 10).porcentaje).toBe(100);
  });
  it("usa las colas de cada máquina en paralelo y respeta prioridades", () => {
    const a = { impresora_id: "a", prioridad: 1, estimados: 60, creada: "1" };
    const plan = planificar([a, { ...a, prioridad: 3, estimados: 15 }, { ...a, impresora_id: "b" }], { a: 30 });
    expect(plan.map((p) => p.fin)).toEqual([45, 105, 60]);
  });
  it("separa desgaste, electricidad y material de una impresión personal", () => {
    expect(estimarCosto({ segundos: 5400, watts: 100, kwh: 20000, desgaste: 40000, material: 12500 })).toEqual({
      energia: 30,
      maquina: 600,
      material: 125,
      total: 755,
    });
  });
  it("no cuenta una máquina con lectura vencida", () => {
    expect(vigente("2026-01-01T00:00:00Z", Date.parse("2026-01-01T00:02:00Z"))).toBe(false);
  });
});
