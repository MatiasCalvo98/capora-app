import { expect, it } from "vitest";
import { descuentoParaNeto, netoCanal, precioParaNeto } from "./costos";
import { evolucion, rankings, resultado, resumen, ocurrencias, type Registro } from "./rentabilidad";
import type { Pedido } from "./pedidos";

const canal = { nombre:"Tienda", comisionPct:0.15, iibbPct:0.03, cargoFijo:100 };
const pedido: Pedido = { id:"a", numero:1, cliente:null, presupuestoId:null, entrega:null, consumido:true,
  creado:"2026-11-20", finalizado:"2026-12-02T01:00:00Z", estado:"entregado", descuento:0.1,
  notas:null, sena:8280, total:16560, cobrado:8280, canal:"Tienda", condiciones:canal, reserva:220,
  items:[{descripcion:"Soportes", cantidad:4, precio:4600, costo:1255, impresion:1155, insumos:100}] };
const registro: Registro = { materiales:2800, minutos:120, manual:12, energiaHora:10, desgasteHora:390,
  trabajoHora:6000, impresora:"a", cargos:{envio:1000} };
const fallas = [{ costo:1840, minutos:60 }];
const dia = { desde:"2026-12-01", hasta:"2026-12-01" };

it("cuatro soportes, sin duplicar la reserva, el stock o las pérdidas", () => {
  const r = resultado(pedido, registro, fallas);
  expect(r).toMatchObject({venta:16560, previsto:5020, estimada:8159.2, produccion:4800, perdidas:1840,
    comercial:4380.8, ganancia:5539.2, diferencia:-2620, hora:1846.4, confirmado:true});
  expect(r.margen).toBeCloseTo(0.3345,4);
  expect(r.estimada! / pedido.total).toBeCloseTo(0.4927,4);
});

it("distingue estimaciones, datos ausentes y cancelaciones con pérdidas", () => {
  expect(resultado(pedido, null, [])).toMatchObject({confirmado:false, ganancia:8159.2});
  expect(resultado({...pedido,items:[{descripcion:"Otro",cantidad:1,precio:16560}]}, null, [])).toMatchObject({ganancia:null});
  expect(resultado(pedido, registro, [{costo:null,minutos:5}]).ganancia).toBeNull();
  expect(resultado({...pedido,estado:"cancelado"},null,fallas)).toMatchObject({venta:0, comercial:0, ganancia:-1840});
});

it("separa cobros vigentes y entrega en Argentina, sin sumar trabajos abiertos", () => {
  const r = resumen([resultado(pedido,registro,fallas), resultado({...pedido,estado:"imprimiendo"},null,[])],
    [{fecha:dia.desde,monto:1000},{fecha:dia.desde,monto:400,anulado:"sí"},{fecha:"2026-11-30",monto:600}],
    [{fecha:dia.desde,monto:1500,mensual:false,hasta:null}], dia);
  expect(r).toMatchObject({ventas:16560,cobros:1000,pendiente:8280,antes:5539.2,ganancia:4039.2});
});

it("carga cada mensualidad una sola vez y conserva el día de origen", () => {
  const gasto = { fecha:"2024-01-31",mensual:true,hasta:"2024-04-01",monto:50 };
  expect(ocurrencias(gasto,{desde:"2024-02-01",hasta:"2024-05-31"})).toEqual(["2024-02-29","2024-03-31"]);
});

it("busca el mínimo aun si cambia el cargo en el límite", () => {
  const c = {...canal, extras:{financiacionPct:0.05, publicidadPct:0.02, envio:500, otros:50,
    tramos:[{desde:10000,cargo:0},{desde:20000,cargo:2000}]}};
  expect(netoCanal(10000,c).neto).toBeCloseTo(6950);
  expect(precioParaNeto(6900,c)).toBe(10000);
  expect(precioParaNeto(14451,c)).toBe(22668);
  expect(precioParaNeto(10000+1255,canal)).toBe(13847.57);
  expect(()=>precioParaNeto(100,{...c,comisionPct:0.95})).toThrow();
});

it("salta tramos inalcanzables con descuentos de dos decimales",()=>{
  const c={...canal,comisionPct:0,iibbPct:0,cargoFijo:1000,
    extras:{financiacionPct:0,publicidadPct:0,envio:0,otros:0,tramos:[{desde:5000.1,cargo:0},{desde:5000.5,cargo:1000}]}};
  expect(precioParaNeto(5000,c)).toBe(5000.1);
  expect(descuentoParaNeto(5000,c,10000)).toBe(0.4);
});

it("reparte un pedido mixto sin inventar ventas ni duplicar gastos",()=>{
  const r=resultado({...pedido,items:[{...pedido.items[0],cantidad:3},{...pedido.items[0],descripcion:"Caja",cantidad:1}]},registro,fallas);
  const grupos=rankings([r]);
  expect(grupos.productos[0].ganancia).toBeCloseTo(4154.4);
  expect(grupos.productos[1].ganancia).toBeCloseTo(1384.8);
  expect(grupos.canales[0].ganancia).toBeCloseTo(5539.2);
  const informe=resumen([r],[],[{fecha:dia.desde,mensual:false,monto:400,hasta:null}],dia);
  const serie=evolucion({...informe,fallas:[{fecha:"2026-11-30",costo:1840}]},dia);
  expect(serie[0]).toMatchObject({ventas:16560,ganancia:5139.2,fallas:0});
});
