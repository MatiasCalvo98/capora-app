import { describe, expect, it, vi } from "vitest";
import { conciliar, type Reserva } from "./conciliacion";

const local:Reserva={contrato:"demo",referencia:"ref",precio:11900,pagos:[]};
const cuenta={vendedor:"123",aplicacion:"9",productivo:false};
const contrato={id:"demo",external_reference:"ref",status:"authorized",collector_id:123,payer_id:456,application_id:9,
  auto_recurring:{currency_id:"ARS",frequency:1,frequency_type:"months",transaction_amount:11900}};
const cuota={id:25,preapproval_id:"demo",status:"processed",payment:{id:44,status:"approved"},currency_id:"ARS",transaction_amount:"11900.00"};
const pago={id:44,external_reference:"ref",collector_id:123,payer:{id:456},live_mode:false,status:"approved",transaction_amount:11900,
  currency_id:"ARS",transaction_amount_refunded:0};
function ensayo(cambios:Record<string,unknown>={}){
  const datos:Record<string,unknown>={
    "preapproval/demo":contrato,
    "authorized_payments/search?preapproval_id=demo&limit=15&offset=0":{results:[cuota]},
    "authorized_payments/25":cuota,"v1/payments/44":pago,...cambios
  };
  const leer=vi.fn(async(ruta:string)=>{
    if(!Object.hasOwn(datos,ruta)) throw Error("Petición inesperada: "+ruta);
    return datos[ruta];
  });
  return {leer,comprobar:(reserva=local)=>conciliar(reserva,cuenta,leer)};
}

describe("recuperación de una cuota sin webhook",()=>{
  it("confirma una cuota por la cadena de identificadores y solo con lecturas",async()=>{
    const {comprobar,leer}=ensayo();
    expect(await comprobar()).toEqual({estado:"confirmado",pago:"44"});
    expect(leer).toHaveBeenCalledTimes(4);
  });
  it("reproduce la discrepancia del ensayo de $11.900 y conserva ambos motivos",async()=>{
    const e=ensayo({"v1/payments/44":{...pago,live_mode:true,payer:{id:789}}});
    expect(await e.comprobar()).toEqual({estado:"revision",motivos:["comprador","ambiente"]});
  });
  it.each([
    {collector_id:111},{application_id:7},{payer:{id:789}},{payer:null},{transaction_amount:1},
    {external_reference:"ajena"},{currency_id:"USD"},{id:45},{live_mode:true},{live_mode:undefined},
    {status:"rejected"},{status:"refunded"},{status:"charged_back"},{transaction_amount_refunded:1},
    {transaction_amount_refunded:null},{metadata:{preapproval_id:"ajeno"}}
  ])("no concede acceso con un pago incompatible %j",async datos=>{
    expect((await ensayo({"v1/payments/44":{...pago,...datos}}).comprobar()).estado).toBe("revision");
  });
  it.each([{external_reference:"ajena"},{collector_id:1},{id:"otro"},{application_id:8},
    {auto_recurring:{...contrato.auto_recurring,frequency:2}}])("exige el contrato correcto %j",async cambio=>{
    const e=ensayo({"preapproval/demo":{...contrato,...cambio}});
    expect((await e.comprobar()).estado).toBe("revision");
    expect(e.leer).toHaveBeenCalledTimes(1);
  });
  it.each(["pending","paused","cancelled"])("no acredita contratos %s",async status=>{
    const e=ensayo({"preapproval/demo":{...contrato,status}});
    expect((await e.comprobar()).estado).toBe("pendiente");
    expect(e.leer).toHaveBeenCalledTimes(1);
  });
  it.each([{preapproval_id:"ajeno"},{payment:{id:43,status:"approved"}},{id:55},{status:"scheduled"},{transaction_amount:100}])("exige coincidencia del detalle de la cuota %j",async datos=>{
    expect((await ensayo({"authorized_payments/25":{...cuota,...datos}}).comprobar()).estado).toBe("revision");
  });
  it("omite pagos contabilizados y busca la siguiente página",async()=>{
    const primera={...cuota,id:23,payment:{id:43,status:"approved"}};
    const e=ensayo({
      "authorized_payments/search?preapproval_id=demo&limit=15&offset=0":{paging:{total:2},results:[primera]},
      "authorized_payments/search?preapproval_id=demo&limit=15&offset=1":{paging:{total:2},results:[cuota]}
    });
    expect(await e.comprobar({...local,pagos:["43"]})).toEqual({estado:"confirmado",pago:"44"});
    expect((await ensayo().comprobar({...local,pagos:["44"]})).estado).toBe("pendiente");
  });
  it("una caída de la API no se transforma en un pago",async()=>{
    await expect(conciliar(local,cuenta,async()=>{throw Error("timeout")})).rejects.toThrow("timeout");
  });
});
