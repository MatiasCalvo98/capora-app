// Desactivar en el lanzamiento comercial junto con la migración de inicio de prueba.
export const BETA_PRO = true;

export const precioPro = (fundador: boolean) => fundador ? 11900 : 15900;

export const recursos = {
  archivos: "3MF en el taller", presupuestos: "Presupuestos", pedidos: "Pedidos",
  productos: "Productos activos", clientes: "Clientes", impresoras: "Impresoras activas", conexiones: "Conexiones",
};
type Contadores = Record<keyof typeof recursos,number>;
export type MiPlan = {
  pro:boolean; duenio:boolean; dias:number; hasta:string|null; estado:"beta"|"prueba"|"activo"|"cancelado"|"maker"|"cortesia";
  renovacion:"pendiente"|"activo"|"pausado"|"cancelado"|null; precio:number; cuotas:number;
  garantia:boolean; solicitud:boolean; invitacion:string|null; credito:number; referido:boolean;
  uso:Contadores; limites:Contadores; horas:number; mes:string; pendiente:number;
};

export function simularMargen(pedidos:number, adicional:number, fundador:boolean, beta=false) {
  const bruto=pedidos*adicional;
  if(beta) return {mes:bruto,anio:12*bruto};
  return {mes:bruto-precioPro(fundador),anio:12*bruto-6*(precioPro(fundador)+precioPro(false))};
}

export function objetivoMensual(meta:number,ganancia:number,unidades:number,minutos:number,capacidad:number) {
  if(![meta,ganancia,unidades,minutos,capacidad].every(n=>Number.isFinite(n)&&n>0) || !Number.isInteger(unidades)) return null;
  const piezas=Math.ceil(meta/ganancia);
  const placas=Math.ceil(piezas/unidades);
  const horas=Math.ceil(placas*minutos/60);
  return {piezas,placas,horas,faltan:Math.max(0,horas-capacidad)};
}
