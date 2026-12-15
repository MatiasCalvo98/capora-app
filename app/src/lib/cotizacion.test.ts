import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { simularVolumen } from "./cotizacion";
import { leerItemCalculadora, precioItem } from "./item-calculadora";
import { abrir3mf, datosDePlacas, interpretar3mf } from "./tresmf";
import { analizarProducto } from "./calculo-producto";
import { calcularPresupuesto } from "./presupuesto";
import { multiplicadorDeMargen, precioDirecto, precioSugerido } from "./costos";
import type { Insumo, Taller } from "./datos/tipos";

const canal = { id: "ch", nombre: "Canal", comisionPct: 0.15, cargoFijo: 100, iibbPct: 0.03 };
const taller: Taller = { id: "t", nombre: "Taller", multObjetivo: 3, multMinimo: 2, precioKwh: 100, horaTrabajo: 6000, reservaFallas: 0.05, plan: "gratis", contacto: null, logoPath: null };
const impresora = { id: "i", nombre: "A1", modelo: null, consumoWatts: 100, amortizacionHora: 390 };
const bobina = (id: string, precioUnidad: number): Insumo => ({
  id, nombre: id, tipo: "filamento", unidad: "g", precioUnidad, activo: true, presentacion: 1000, precios: [], variacion: null, material: "PLA", colorHex: null,
});
const producto = {
  id: "p", nombre: "Soporte", activo: true, descripcion: null, impresoraId: "i", minutosImpresion: 120, minutosTrabajo: 12,
  unidadesPorPlaca: 4, reservaFallas: null, extraPlaca: 400, precioKwh: null,
};
const contexto = { taller, impresoras: [impresora], canales: [canal], insumos: new Map([["1", bobina("1", 18)], ["2", bobina("2", 30)]]) };
const lineas = [100, 20].map((cantidad, orden) => ({ cantidad, orden, productoId: "p", id: String(orden), insumoId: String(orden + 1) }));
const datos = { producto, lineas, precios: [{ productoId: "p", canalId: "ch", precio: 4600 }] };

describe("Cotización de cuatro soportes", () => {
  it("transfiere los consumos por índice desde un archivo comprimido, incluso con el mismo color", async () => {
    const archivo = new File([new Uint8Array(zipSync({
      "3D/3dmodel.model": strToU8("<model/>"),
      "Metadata/slice_info.config": strToU8(`<config><plate><metadata key="index" value="1"/>
        <metadata key="prediction" value="7200"/><metadata key="weight" value="120"/>
        <filament id="1" type="PLA" color="#FFFFFF" used_g="100"/>
        <filament id="2" type="PLA" color="#FFFFFF" used_g="20"/></plate></config>`),
    }))], "soportes.3mf");
    const proyecto = await abrir3mf(archivo);
    const d = datosDePlacas(proyecto.placas);
    expect(d).toMatchObject({ minutos: 120, gramos: 120, faltan: 0, filamentos: [{ indice: 1, gramos: 100 }, { indice: 2, gramos: 20 }] });
    const parcial = datosDePlacas([...proyecto.placas, { indice: 2, nombre: "Otra", gramos: null, segundos: null, filamentos: [] }]);
    expect(parcial).toMatchObject({ minutos: 120, gramos: 120, faltan: 1 });
  });

  it("conserva el embalaje al reabrir y congela el costo al presupuestar", () => {
    const r = analizarProducto(datos, contexto);
    expect(r.costo).toMatchObject({ subtotalImpresion: 4400, reserva: 220, totalPlaca: 5020, porUnidad: 1255, unidad: { impresion: 1155, insumos: 100 } });
    expect(precioDirecto(r.costo.unidad, 3)).toBe(3595);
    expect(r.canales[0]).toMatchObject({ precio: 4600, sugerido: 4600, ganancia: 2417, porHora: 4834 });
    const items = [{ cantidad: 4, costo: r.costo.unidad, precioUnitario: 4600 }];
    const opciones = { ...taller, canal, descuentoPct: 0, senaPct: 0.5 };
    const insumos = new Map(contexto.insumos).set("1", bobina("1", 22));
    const hoy = analizarProducto(datos, { ...contexto, insumos });
    expect(hoy.costo.porUnidad).toBe(1360);
    expect(hoy.canales[0]).toMatchObject({ precio: 4600, sugerido: 4900 });
    expect(calcularPresupuesto(items, opciones)).toMatchObject({ total: 18400, ganancia: 9668, sena: 9200 });
    const rebajado = calcularPresupuesto(items, { ...opciones, descuentoPct: 0.1 });
    expect(rebajado).toMatchObject({ total: 16560, saldo: 8280 });
    expect(rebajado.ganancia).toBeCloseTo(8159.2);
  });

  it("respeta luz y reserva específicas sin afectar el embalaje", () => {
    const r = analizarProducto({ ...datos, producto: { ...producto, precioKwh: 200, reservaFallas: 0 } }, contexto);
    expect(r.costo.totalPlaca).toBe(4820);
  });

  it("el objetivo ×3 de la base no sube un escalón de $100 por precisión", () => {
    const directo = { nombre: "Directo", comisionPct: 0, cargoFijo: 0, iibbPct: 0 };
    expect(precioSugerido({ impresion: 1000, insumos: 0 }, directo, multiplicadorDeMargen(0.6667))).toBe(3000);
  });
});

describe("Proyectos incompletos y consumos", () => {
  const plate = (id: number, gramos: number, atributos: string) => `<plate>
    <metadata key="index" value="${id}"/><metadata key="weight" value="${gramos}"/>
    <metadata key="prediction" value="3600"/><filament id="1" used_g="${gramos}" ${atributos}/></plate>`;

  it("agrega el mismo índice y muestra purga y soportes sin duplicar gramos", () => {
    const laminado = plate(1, 30, 'flush_g="4" support_g="3"') + plate(2, 70, 'flush_g="6" support_g="2"');
    const d = datosDePlacas(interpretar3mf("varias.3mf", { laminado }).placas);
    expect(d).toMatchObject({ minutos: 120, placas: 2, gramos: 100, filamentos: [{ indice: 1, gramos: 100 }], purga: 10, soportes: 5 });
  });
  it("descarta desgloses que superan el consumo", () => {
    const laminado = plate(1, 10, 'flush_g="9" support_g="8"');
    expect(datosDePlacas(interpretar3mf("prueba.3mf", { laminado }).placas)).toMatchObject({ gramos: 10, purga: null, soportes: null });
  });
  it("conserva gramos aunque falte tiempo y advierte si el peso no coincide", () => {
    const laminado = plate(1, 10, "").replace("prediction", "otra").replace('used_g="10"', 'used_g="8"');
    expect(datosDePlacas(interpretar3mf("parcial.3mf", { laminado }).placas)).toMatchObject({
      minutos: null, gramos: 10, filamentos: [{ gramos: 8 }], faltan: 1, inconsistente: true,
    });
  });
});

describe("Transferencia y simulación comercial", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const params = { descripcion: "Soporte", impresion: "1155", insumos: "100", mult: "3", cantidad: "4", canal: id };
  const { costo } = analizarProducto(datos, contexto);
  it("cambia de canal al crear el presupuesto y conserva la cantidad", () => {
    const item = leerItemCalculadora(params)!;
    expect(item.cantidad).toBe(4);
    expect(precioItem(item, [{ ...canal, id }])).toBe(4600);
    expect(precioItem({ ...item, canal: "" }, [])).toBe(3595);
    expect(precioItem(item, [])).toBeNull();
    expect(precioItem(item, [{ ...canal, id, comisionPct: 0.97 }])).toBeNull();
  });
  it("rechaza importes, cantidades y canales inválidos antes de escribir", () => {
    for (const cambio of [{ cantidad: "1.5" }, { impresion: "-2" }, { insumos: "" }, { mult: "NaN" }, { canal: "otro" }]) {
      expect(leerItemCalculadora({ ...params, ...cambio })).toBeNull();
    }
  });
  it("alcanza el objetivo con 2,04% y lo pierde con 2,05%", () => {
    const r = simularVolumen(costo, 4, 4, 0, canal, 4600, 0, 3)!;
    expect(r.descuentoMaximo).toBeCloseTo(0.0204);
    expect(r.gananciaTotal).toBeCloseTo(9668);
    expect(r.minimo).toBe(4506.1);
    expect(4600 * (1 - 0.0204)).toBeGreaterThanOrEqual(r.minimo);
    expect(4600 * (1 - 0.0205)).toBeLessThan(r.minimo);
  });
  it("cuenta dos placas para cinco piezas y cobra el extra del pedido una vez", () => {
    const r = simularVolumen(costo, 4, 5, 300, canal, 4600, 0.1, 3)!;
    expect(r).toMatchObject({ placas: 2, descuentoMaximo: null, total: 20700 });
    expect(r.gananciaTotal).toBeCloseTo(6134);
    expect(simularVolumen(costo, 4, 0, 0, canal, 4600, 0, 3)).toBeNull();
  });
});
