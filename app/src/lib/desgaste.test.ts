import { expect, test } from "vitest";
import { DESGASTE_INICIAL, estimarDesgaste, leerDesgaste, referencia } from "./desgaste";
import { estimar, florero } from "./primera-cotizacion";

test("el desgaste reparte la compra y los repuestos entre las horas de uso", () => {
  expect(DESGASTE_INICIAL).toBe(230);
  expect(estimarDesgaste({ ...referencia, valor: "800.000", horas: "4.000" })).toBe(210);
  expect(estimarDesgaste({ ...referencia, valor: "800.000", horas: "4000", porcentaje: "2,5" })).toBe(205);
  expect(estimarDesgaste({ ...referencia, valor: "0", horas: "4320", repuestos: "200.000" })).toBe(46.3);
});

test("acepta cero explícito y rechaza estimaciones incompletas o fuera de rango", () => {
  expect(leerDesgaste("0")).toBe(0);
  expect(leerDesgaste("115,25")).toBe(115.25);
  for (const valor of ["", "abc", "-1", "1,235", "1e19"]) expect(leerDesgaste(valor)).toBeNull();
  for (const datos of [{ horas: "0" }, { porcentaje: "101" }, { valor: "-1" }, { repuestos: "" }])
    expect(estimarDesgaste({ ...referencia, ...datos })).toBeNull();
});

test("la tarifa se aplica una vez por tiempo de placa, antes de la reserva y el reparto", () => {
  const datos = { ...florero, horas: "1", minutos: "30", unidades: "3", reserva: "10" };
  const con = estimar({ ...datos, desgaste: "200" }).resultado!;
  const sin = estimar({ ...datos, desgaste: "0" }).resultado!;
  expect(con.costo.totalPlaca - sin.costo.totalPlaca).toBeCloseTo(330);
  expect(con.costo.porUnidad - sin.costo.porUnidad).toBeCloseTo(110);
});
