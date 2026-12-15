import { expect, it } from "vitest";
import { indicadores, saldo, estadoCobro, montoCentavos, coincideCliente, type ResumenPedido } from "./pedidos";

const p: ResumenPedido = { estado: "por_imprimir", total: 16560, cobrado: 0, entrega: "2026-12-15" };
it("la seña solicitada no es un cobro y entregar no cancela el saldo", () => {
  expect(saldo(p)).toBe(16560);
  expect(estadoCobro(p)).toBe("Sin cobrar");
  const entregado = { ...p, estado: "entregado", cobrado: 8280 } as const;
  expect(estadoCobro(entregado)).toBe("Parcial");
  expect(saldo(entregado)).toBe(8280);
  expect(estadoCobro({ ...p, cobrado: 16560 })).toBe("Cobrado");
  expect(saldo({ ...p, total: 33.33, cobrado: 23.31 })).toBe(10.02);
});

it("separa entregas activas, cobros de entregados y cancelaciones a revisar", () => {
  const cancelado = { ...p, estado: "cancelado", cobrado: 8000 } as const;
  expect(estadoCobro(cancelado)).toBe("Revisar cobro");
  expect(indicadores([p, cancelado, { ...p, estado: "para_entregar", entrega: "2026-12-13", cobrado: 16560 },
    { ...p, entrega: null, estado: "entregado", cobrado: 8280 }], "2026-12-15")).toMatchObject({
    activos: 2, hoy: 1, atrasados: 1, listos: 1, pendiente: 24840, comprado: 49680, revisar: 8000,
  });
});

it("valida importes en pesos y conserva centavos", () => {
  expect(montoCentavos("$ 8.280,50")).toBe(828050);
  expect(montoCentavos("10.25")).toBe(1025);
  for (const monto of ["", "0", "-50", "0,001", "1,001", "25%", "2e3", "1,2,3", "10000000000000000"]) {
    expect(montoCentavos(monto)).toBeNull();
  }
});

it("busca por nombre o contacto sin confundir acentos ni formato de teléfono", () => {
  const c = { nombre: "María López", contacto: "+54 11 5555-1234" };
  expect(coincideCliente(c, "maria lopez")).toBe(true);
  expect(coincideCliente(c, "55551234")).toBe(true);
  expect(coincideCliente(c, "otra")).toBe(false);
});
