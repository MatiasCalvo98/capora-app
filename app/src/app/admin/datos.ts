export type Dia = {dia:string; altas:number; activos:number; visitas:number};
export type Resumen = {
  fecha:string; usuarios:number; altas:number; talleres:number;
  uso:{hoy:number; semana:number; mes:number; usuarios:number; talleres:number};
  serie:Dia[]; planes:Record<string,number>; tiendas:number; publicados:number;
  productos:number; conexiones:number; presupuestos:number; pedidos:number;
  facturacion:{mrr:number; pagas:number; canceladas:number; pausadas:number; pendientes:number; fundadores:number; referidos:number};
  bajas:{base:number; perdidos:number}; fallidos:number;
  pagos:{neto:number; cantidad:number; reintegros:number};
  eventos:Record<string,number>; primeros:Record<string,number>;
  campanas:{origen:string; medio:string|null; campana:string|null; visitas:number; cotizaciones:number; altas:number}[];
};
type Fecha = string|null;
type Cuenta = {id:string; nombre:string; alta:Fecha; ultima:Fecha};
export type Usuario = Cuenta & {email:string; ingreso:Fecha; suspendida:boolean; operador:boolean};
export type Taller = Cuenta & {
  fundador:boolean; credito:number; referido:boolean; permanente:boolean; beta:boolean;
  cortesia:Fecha; hasta:Fecha; fin:Fecha; plan:string; estado:string|null;
  precio:number|null; slug:string|null; publicada:boolean|null;
};
export type Registro = {
  id:number; fecha:string; accion:string; motivo:string; anterior:Fecha; nuevo:Fecha;
  taller:string|null; usuario:string|null; autor:string; destino:string;
};
type Vinculo = {id:string; nombre:string; nota:string};
export type Detalle = {
  usuario:Usuario|null; taller:Taller|null; miembros:Vinculo[]; talleres:Vinculo[];
  uso:Record<string,number>|null; dias:number; origen:string|null;
  actividad:{tipo:string;fecha:string}[]; historial:Registro[];
  renovaciones:{estado:string;fecha:string}[];
};
export type Lista = {total:number; filas:(Usuario|Taller|Registro)[]};
export type Seccion = "resumen"|"usuarios"|"talleres"|"suscripciones"|"actividad"|"auditoria"|"crecimiento"|"vivo";
export const acciones = {
  cortesia:"Regalar Pro", retirar:"Retirar cortesía", extender:"Extender prueba",
  suspender:"Suspender acceso", reactivar:"Reactivar acceso",
};
export type Accion = keyof typeof acciones;
export const eventos:Record<string,string> = {
  actividad:"Entró al taller", calculadora:"Calculó una pieza", producto:"Guardó un producto",
  presupuesto:"Creó un presupuesto", pedido:"Registró un pedido", archivo:"Importó un 3MF",
  pago:"Pagó Pro", publicacion:"Publicó una ficha", conexion:"Vinculó Connect",
};
export const fecha=(iso:Fecha,hora=false)=>iso?new Date(iso).toLocaleString("es-AR",{
  timeZone:"America/Argentina/Buenos_Aires",day:"numeric",month:"short",year:"numeric",
  ...(hora?{hour:"2-digit",minute:"2-digit"}:{}),
}):"Sin registro";
export const porcentaje=(parte:number,total:number)=>total?(100*parte/total).toLocaleString("es-AR",{maximumFractionDigits:1})+" %":"—";
