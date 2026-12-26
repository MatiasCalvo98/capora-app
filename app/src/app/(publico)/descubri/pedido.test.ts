import { expect, it } from "vitest";
import { pedidoDemo } from "./pedido";

it("lleva el mismo precio y cantidades del presupuesto al saldo, material y resultado",()=>{
  expect(pedidoDemo(12500,20,true,false,true)).toEqual({
    lista:250000,total:225000,sena:67500,saldo:157500,consumo:3200,
    produccion:108800,reimpresion:4200,ganancia:112000
  });
  expect(pedidoDemo(10000,30,false,true,false)).toEqual({
    lista:300000,total:300000,sena:90000,saldo:0,consumo:4800,
    produccion:163200,reimpresion:0,ganancia:136800
  });
});

it("el cobro del saldo no modifica el margen y una pérdida conserva su signo",()=>{
  expect(pedidoDemo(5500,10,true,true,true).ganancia).toBe(-9100);
  expect(pedidoDemo(5500,10,true,false,true).ganancia).toBe(-9100);
});
