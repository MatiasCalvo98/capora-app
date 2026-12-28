export const PRECIO_FOUNDER = 11900;
export const PRECIO_REGULAR = 22000;
export const MESES_FOUNDER = 6;
export const precioPro = (fundador: boolean) => fundador ? PRECIO_FOUNDER : PRECIO_REGULAR;
export const ahorroFounder = MESES_FOUNDER * (PRECIO_REGULAR - PRECIO_FOUNDER);
export const descuentoFounder = Math.round(100 * (1 - PRECIO_FOUNDER / PRECIO_REGULAR));

export const recursos = {
  archivos: "3MF en el taller", presupuestos: "Presupuestos", pedidos: "Pedidos",
  productos: "Productos activos", clientes: "Clientes", impresoras: "Impresoras activas", conexiones: "Conexiones",
};
type Contadores = Record<keyof typeof recursos,number>;
export type MiPlan = {
  pro:boolean; duenio:boolean; dias:number; hasta:string|null; estado:"beta"|"prueba"|"activo"|"cancelado"|"maker"|"cortesia";
  renovacion:"pendiente"|"activo"|"pausado"|"cancelado"|null; precio:number; cuotas:number;
  avisos?:boolean; garantia:boolean; diasGarantia:number; primerPago:boolean; solicitud:boolean; invitacion:string|null; credito:number; referido:boolean;
  uso:Contadores; limites:Contadores; horas:number; mes:string; pendiente:number;
};

export function simularMargen(pedidos:number, adicional:number, fundador:boolean, beta=false) {
  const bruto=pedidos*adicional;
  if(beta) return {mes:bruto,anio:12*bruto};
  return {mes:bruto-precioPro(fundador),anio:12*(bruto-PRECIO_REGULAR)+(fundador?ahorroFounder:0)};
}

export function objetivoMensual(meta:number,ganancia:number,unidades:number,minutos:number,capacidad:number) {
  if(![meta,ganancia,unidades,minutos,capacidad].every(n=>Number.isFinite(n)&&n>0) || !Number.isInteger(unidades)) return null;
  const piezas=Math.ceil(meta/ganancia);
  const placas=Math.ceil(piezas/unidades);
  const horas=Math.ceil(placas*minutos/60);
  return {piezas,placas,horas,faltan:Math.max(0,horas-capacidad)};
}

export function avisoDePlan(plan:Pick<MiPlan,"estado"|"duenio"|"renovacion"|"dias"|"cuotas">&Partial<Pick<MiPlan,"hasta">>) {
  if(!plan.duenio) return null;
  if(plan.renovacion==="pendiente") return {id:"pendiente",titulo:"Tu pago todavía no se confirmó.",accion:"Revisar autorización"};
  if(plan.renovacion==="pausado") return {id:"pausa",titulo:"La renovación de Pro está en pausa.",accion:"Revisar mi plan"};
  if(plan.renovacion==="activo"&&plan.estado==="maker")
    return {id:"cobro",titulo:"Falta confirmar el último pago de Pro.",accion:"Revisar el pago"};
  if(plan.estado==="maker") return {id:"maker",titulo:"Estás en Maker. Tu historial sigue disponible.",accion:"Volver a Pro"};
  if(plan.estado==="cortesia" && plan.hasta===null) return null;
  if(plan.dias<1||plan.dias>7) return null;
  const hito=plan.dias===1?1:plan.dias<=3?3:7;
  if(plan.estado==="cancelado"||plan.estado==="prueba"||plan.estado==="cortesia"){
    const nombre=plan.estado==="prueba"?"Tu prueba Pro":"Tu acceso a Pro";
    return {id:plan.estado+hito,titulo:nombre+(hito===1?" termina en menos de un día.":" termina en "+plan.dias+" días.")+" Después seguís en Maker sin cargos.",
      accion:plan.estado==="cancelado"?"Ver vencimiento":"Ver opciones"};
  }
  return null;
}
