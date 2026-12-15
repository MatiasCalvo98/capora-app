import { expect, it } from "vitest";
import { agrupar, disponibilidad, leerCantidad, resumenMes } from "./inventario";
import { leerItemCalculadora } from "./item-calculadora";

it("agrupa por insumo y reserva primero lo comprometido antes, con precisión de milésimas", () => {
  expect(agrupar([{insumo:"a",cantidad:0.1},{insumo:"a",cantidad:0.2}])).toEqual([{insumo:"a",cantidad:0.3}]);
  const r = disponibilidad(100, 25, [
    { pedido_id:"b", cantidad:65, creada_at:"2026-12-02" }, { pedido_id:"a", cantidad:55, creada_at:"2026-12-01" },
  ]);
  expect(r).toMatchObject({ reservado:120, disponible:-20, bajo:true, faltantes:{ b:20 } });
  expect(disponibilidad(25,25,[]).bajo).toBe(true);
});

it("valida cantidades locales y conserva el material de la calculadora", () => {
  expect(leerCantidad("1.200,125")).toBe(1200.125);
  expect(leerCantidad("-12,5")).toBe(-12.5);
  for (const x of ["", "0,0001", "4%", "1e3","3,1,1"]) expect(leerCantidad(x)).toBeNull();
  const entrada = {cantidad:"4", descripcion:"Caso", mult:"3", impresion:"20", insumos:"10", canal:""};
  const insumo="00000000-0000-4000-8000-000000000005";
  expect(leerItemCalculadora({...entrada, materiales:insumo+"=32.1"})?.materiales).toEqual([{insumo,cantidad:32.1}]);
  expect(leerItemCalculadora({...entrada, materiales:"otro=12"})).toBeNull();
});

it("suma solo gramos de impresión y merma, y marca costos pendientes",()=>{
  const m = (tipo:string, cantidad:number,insumo_id="a")=>({tipo,cantidad,insumo_id});
  expect(resumenMes([m("consumo",-300),m("ajuste",-100),m("falla",-80),m("consumo",-4,"b")],
    [{costo_centavos:184000},{costo_centavos:null}], new Set(["a"])))
    .toEqual({ gramos:380, perdidos:80, costo:1840, incompletas:1 });
});
