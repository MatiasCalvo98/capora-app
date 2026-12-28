import { reserva } from "./conciliacion";
import { describe, expect, it } from "vitest";
import { avisoDePlan, objetivoMensual, simularMargen, precioPro, descuentoFounder, ahorroFounder } from "./suscripcion";
import { enlacePago, mensualidad, firmaValida, validarCuota } from "./mercadopago";
import { createHmac } from "node:crypto";

describe("oferta de Capora",()=>{
  it("no descuenta cuotas ficticias del margen en la beta",()=>{
    expect(simularMargen(25,1500,true,true)).toEqual({mes:37500,anio:450000});
  });
  it("separa los seis meses promocionales del resto del año",()=>{
    expect(precioPro(true)).toBe(11900);
    expect(precioPro(false)).toBe(22000);
    expect(ahorroFounder).toBe(60600);
    expect(descuentoFounder).toBe(46);
    expect(simularMargen(25,1500,false)).toEqual({mes:15500,anio:186000});
    expect(simularMargen(25,1500,true)).toEqual({mes:25600,anio:246600});
    expect(simularMargen(2,100,false)).toEqual({mes:-21800,anio:-261600});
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
it("solo abre el checkout acordado para ese taller, precio y frecuencia",()=>{
  const condiciones=mensualidad(11900);
  expect(condiciones).toEqual({transaction_amount:11900,currency_id:"ARS",frequency_type:"months",frequency:1,repetitions:6});
  expect(mensualidad(22000)).toEqual({transaction_amount:22000,currency_id:"ARS",frequency_type:"months",frequency:1});
  expect(()=>mensualidad(15900)).toThrow();
  for(const precio of [11900,15900,22000]) {
    expect(reserva.parse({contrato:"abc",referencia:"ref",pagos:[],precio}).precio).toBe(precio);
  }
  expect(reserva.safeParse({contrato:"abc",referencia:"ref",pagos:[],precio:22001}).success).toBe(false);
  const mp={id:"abc",external_reference:"ref",init_point:"https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=abc",status:"pending",auto_recurring:condiciones};
  expect(enlacePago(mp,"ref",11900,null)).toEqual({id:"abc",url:mp.init_point});
  expect(enlacePago({...mp,auto_recurring:{...condiciones,repetitions:null,transaction_amount:"11900.00",
    start_date:"2027-01-01T00:00:00Z",end_date:"2027-07-01T00:00:00Z"}},"ref",11900,"abc").id).toBe("abc");
  for(const cambio of [{id:"otro"},{init_point:mp.init_point+"x"},{external_reference:"otra"},{status:"authorized"},
    {init_point:"https://www.mercadopago.com.ar.example"},{init_point:"http://www.mercadopago.com.ar/"},
    ...[{repetitions:7},{repetitions:null},{transaction_amount:15900},{frequency:2},{currency_id:"USD"}].map(x=>({auto_recurring:{...condiciones,...x}}))])
    expect(()=>enlacePago({...mp,...cambio},"ref",11900,"abc")).toThrow();
});
it("recuerda los hitos de prueba al titular y distingue Maker de un pago pendiente",()=>{
  const base={duenio:true,estado:"prueba" as const,renovacion:null,cuotas:0,dias:14};
  expect(avisoDePlan(base)).toBeNull();
  expect(avisoDePlan({...base,estado:"cortesia",dias:1,hasta:null})).toBeNull();
  expect([7,4,3,2,1].map(dias=>avisoDePlan({...base,dias})?.id)).toEqual(["prueba7","prueba7","prueba3","prueba3","prueba1"]);
  expect(avisoDePlan({...base,duenio:false,dias:1})).toBeNull();
  expect(avisoDePlan({...base,estado:"maker",dias:0})?.id).toBe("maker");
  expect(avisoDePlan({...base,estado:"maker",renovacion:"pendiente"})?.id).toBe("pendiente");
  expect(avisoDePlan({...base,estado:"activo",renovacion:"activo",dias:1})).toBeNull();
});
