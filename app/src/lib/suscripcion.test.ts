import { describe, expect, it } from "vitest";
import { objetivoMensual, simularMargen, precioPro } from "./suscripcion";
import { firmaValida, validarCuota } from "./mercadopago";
import { createHmac } from "node:crypto";

describe("oferta de Capora",()=>{
  it("no descuenta cuotas ficticias del margen en la beta",()=>{
    expect(simularMargen(25,1500,true,true)).toEqual({mes:37500,anio:450000});
  });
  it("separa los seis meses promocionales del resto del año",()=>{
    expect(precioPro(true)).toBe(11900);
    expect(precioPro(false)).toBe(15900);
    expect(simularMargen(25,1500,true)).toEqual({mes:25600,anio:283200});
    expect(simularMargen(2,100,false)).toEqual({mes:-15700,anio:-188400});
  });
  it("redondea placas completas sin inflar capacidad ni prometer ventas",()=>{
    expect(objetivoMensual(1500000,6800,4,120,110)).toEqual({piezas:221,placas:56,horas:112,faltan:2});
    expect(objetivoMensual(100,0,1,15,3)).toBeNull();
    expect(objetivoMensual(100,50,0,15,3)).toBeNull();
  });
  it("rechaza firmas alteradas y eventos vencidos",()=>{
    const ts="1720000000";
    const firma=createHmac("sha256","local").update("id:abc;request-id:xyz;ts:"+ts+";").digest("hex");
    const h="ts="+ts+",v1="+firma;
    expect(firmaValida(h,"xyz","AbC","local",1720000000000)).toBe(true);
    expect(firmaValida(h,"xyz","AbD","local",1720000000000)).toBe(false);
    expect(firmaValida(h,"xyz","AbC","local",1720000900000)).toBe(false);
  });
  it("exige cobro acreditado, contrato, moneda e importe exactos",()=>{
    const pago={id:9,preapproval_id:"abc",status:"processed",currency_id:"ARS",transaction_amount:11900,payment:{id:11,status:"approved"}};
    expect(validarCuota(pago,"abc",11900)).toBe(true);
    for (const cambio of [{currency_id:"USD"},{preapproval_id:"otro"},{status:"scheduled"},{transaction_amount:1},{payment:{status:"rejected"}}])
      expect(validarCuota({...pago,...cambio},"abc",11900)).toBe(false);
  });
});
