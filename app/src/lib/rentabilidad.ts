import { netoCanal } from "./costos";
import { aCentavos, aPesos } from "./numeros";
import { saldo, type Pedido } from "./pedidos";
import { VENTA_DIRECTA } from "./presupuesto";

export const rubros = { comision:"Comisión", cargoFijo:"Cargos fijos", iibb:"Ingresos Brutos",
  financiacion:"Financiación", publicidad:"Publicidad", envio:"Envío a tu cargo", otros:"Otros cargos" };
export const claves = Object.keys(rubros) as (keyof typeof rubros)[];
export type Cargos = Record<keyof typeof rubros,number>;
export type Registro = { materiales:number; minutos:number; manual:number; impresora:string|null;
  energiaHora:number; desgasteHora:number; trabajoHora:number; cargos:Partial<Cargos> };
type Falla = { costo:number|null; minutos:number };
const pesos = (n:number) => aPesos(aCentavos(n));
const sumar = (valores:number[]) => pesos(valores.reduce((s,n)=>s+n,0));
const zona = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Argentina/Buenos_Aires"});
export const fechaAR = (iso:string) => zona.format(new Date(iso));

export function resultado(p:Pedido, registro:Registro|null, fallas:Falla[], consumo:number|null = null) {
  const cancelado = p.estado === "cancelado";
  const venta = cancelado ? 0 : p.total;
  const previsto = p.items.length && p.items.every(i=>i.costo)
    ? sumar(p.items.map(i=>i.cantidad*i.costo!)) : null;
  const canal = p.condiciones ?? VENTA_DIRECTA;
  const tarifas = p.items.map(i=>netoCanal(i.precio*(1-p.descuento),canal));
  const previstos = {} as Cargos;
  const cargos = {} as Cargos;
  for (const k of claves) {
    previstos[k] = sumar(p.items.map((i,n)=>tarifas[n][k]*i.cantidad));
    cargos[k] = registro?.cargos[k] ?? (cancelado ? 0 : previstos[k]);
  }
  const comercial = sumar(Object.values(cargos));
  const estimada = previsto == null ? null : pesos(p.total-previsto-sumar(Object.values(previstos)));
  const perdidas = sumar(fallas.map(f=>f.costo ?? 0));
  const incompletas = fallas.some(f=>f.costo == null);
  const energia = registro ? pesos(registro.energiaHora*registro.minutos/60) : null;
  const desgaste = registro ? pesos(registro.desgasteHora*registro.minutos/60) : null;
  const trabajo = registro ? pesos(registro.trabajoHora*registro.manual/60) : null;
  // Hasta confirmar, reemplazar la reserva conocida por fallas efectivas. Si no hay
  // desglose histórico ni costos finales, evitar imputar dos veces la misma pérdida.
  const produccion = registro ? sumar([registro.materiales, energia!, desgaste!, trabajo!])
    : cancelado ? consumo ?? 0 : previsto == null || (perdidas && p.reserva == null) ? null
    : pesos(previsto - (perdidas ? p.reserva ?? 0 : 0));
  const ganancia = produccion == null || incompletas ? null : pesos(venta-comercial-produccion-perdidas);
  const minutos = registro ? registro.minutos + fallas.reduce((s,f)=>s+f.minutos,0) : 0;
  return { p, registro, consumo, venta, previsto, previstos, estimada, cargos, comercial, perdidas, incompletas,
    produccion, energia, desgaste, trabajo, ganancia, minutos, confirmado:!!registro && !incompletas,
    diferencia: ganancia == null || estimada == null ? null : pesos(ganancia-estimada),
    margen: venta && ganancia != null ? ganancia/venta : null,
    hora: minutos && ganancia != null ? pesos(ganancia*60/minutos) : null,
    fecha: p.finalizado ? fechaAR(p.finalizado) : null };
}
export type ResultadoPedido = ReturnType<typeof resultado>;
export type Periodo = { desde:string; hasta:string };
export const dentro = (fecha:string, rango:Periodo) => fecha >= rango.desde && fecha <= rango.hasta;
export const categorias = ["Alquiler","Internet","Software","Publicidad","Mantenimiento","Herramientas","Administración","Otro"];
type GastoBase = { monto:number; mensual:boolean; fecha:string; hasta:string|null };
export type Gasto = GastoBase & { id:string; categoria:string; detalle:string };

export function ocurrencias(g:GastoBase, r:Periodo) {
  if (!g.mensual) return dentro(g.fecha,r) ? [g.fecha] : [];
  const fechas:string[] = [];
  const inicio = g.fecha > r.desde ? g.fecha : r.desde;
  const fin = g.hasta && g.hasta < r.hasta ? g.hasta : r.hasta;
  const cursor = new Date(inicio.slice(0,7)+"-01T12:00:00Z");
  while (cursor.toISOString().slice(0,10)<=fin) {
    const mes = cursor.toISOString().slice(0,7);
    cursor.setUTCMonth(cursor.getUTCMonth()+1);
    const ultimo = new Date(cursor.getTime()-86400000).getUTCDate();
    const fecha = mes+"-"+String(Math.min(ultimo,Number(g.fecha.slice(8)))).padStart(2,"0");
    if (fecha>=inicio && fecha<=fin) fechas.push(fecha);
  }
  return fechas;
}

export function resumen(resultados:ResultadoPedido[], pagos:{fecha:string;monto:number;anulado?:string|null}[],
  gastos:GastoBase[], rango:Periodo) {
  const filas = resultados.filter(x=>x.fecha && dentro(x.fecha,rango) && ["entregado","cancelado"].includes(x.p.estado));
  const ventas = sumar(filas.map(x=>x.venta));
  const cobros = sumar(pagos.filter(x=>!x.anulado && dentro(x.fecha,rango)).map(x=>x.monto));
  const pendiente = sumar(filas.map(x=>saldo(x.p)));
  const generales = gastos.flatMap(g=>ocurrencias(g,rango).map(fecha=>({fecha,monto:g.monto})));
  const fijos = sumar(generales.map(x=>x.monto));
  const produccion = sumar(filas.map(x=>x.produccion ?? 0));
  const comercial = sumar(filas.map(x=>x.comercial));
  const perdidas = sumar(filas.map(x=>x.perdidas));
  const pendientes = filas.filter(x=>!x.confirmado).length;
  const antes = filas.some(x=>x.ganancia == null) ? null : pesos(ventas-produccion-comercial-perdidas);
  const ganancia = antes == null ? null : pesos(antes-fijos);
  const minutos = filas.reduce((s,x)=>s+x.minutos,0);
  return { filas, ventas, cobros, pendiente, generales, fijos, produccion, comercial, perdidas,
    pendientes, antes, ganancia, margen: ventas && ganancia != null ? ganancia/ventas : null,
    hora: !pendientes && minutos && ganancia != null ? pesos(ganancia*60/minutos) : null };
}

export function rankings(filas:ResultadoPedido[]){
  type Grupo = {nombre:string; venta:number; ganancia:number; minutos:number; estimado:boolean};
  const canales = new Map<string,Grupo>(), productos = new Map<string,Grupo>();
  function acumular(m:Map<string,Grupo>,id:string,nombre:string,r:ResultadoPedido,peso:number){
    const g=m.get(id)??{nombre,venta:0,ganancia:0,minutos:0,estimado:false};
    g.venta+=r.venta*peso;
    g.ganancia+=r.ganancia!*peso;
    g.minutos+=r.minutos*peso;
    g.estimado ||= !r.confirmado;
    m.set(id,g);
  }
  for(const r of filas){
    if(!r.venta || r.ganancia==null) continue;
    const p=r.p;
    acumular(canales,(p.condiciones as {id?:string})?.id??p.canal,p.canal,r,1);
    const total=p.items.reduce((s,i)=>s+i.precio*i.cantidad,0);
    if(total) for(const i of p.items) acumular(productos,i.productoId??"texto:"+i.descripcion,i.descripcion,r,i.precio*i.cantidad/total);
  }
  const ordenar=(m:Map<string,Grupo>)=>[...m.values()].map(g=>({...g,
    margen:g.venta?g.ganancia/g.venta:0,hora:g.minutos && !g.estimado?g.ganancia*60/g.minutos:null,
  })).sort((a,b)=>b.ganancia-a.ganancia);
  return {canales:ordenar(canales),productos:ordenar(productos)};
}

export function evolucion(datos:ReturnType<typeof resumen> & {fallas:{fecha:string;costo:number|null}[]}, rango:Periodo){
  const fecha=(d:string)=>Date.parse(d+"T12:00:00Z")/86400000;
  const inicio=fecha(rango.desde);
  const dias=fecha(rango.hasta)-inicio+1;
  const paso=Math.ceil(dias/12);
  const iso=(dia:number)=>new Date(dia*86400000).toISOString().slice(0,10);
  const serie=Array.from({length:Math.ceil(dias/paso)},(_,i)=>({
    desde:iso(inicio+i*paso), hasta:iso(inicio+Math.min((i+1)*paso,dias)-1),
    ventas:0, ganancia:0, incompleto:false, fallas:0, perdida:0, sinCosto:false,
  }));
  const indice=(d:string)=>Math.floor((fecha(d)-inicio)/paso);
  for(const r of datos.filas){
    const b=serie[indice(r.fecha!)];
    b.ventas+=r.venta;
    b.ganancia+=r.ganancia??0;
    b.incompleto ||= r.ganancia==null;
  }
  for(const g of datos.generales) serie[indice(g.fecha)].ganancia-=g.monto;
  for(const f of datos.fallas) if(dentro(f.fecha,rango)){
    const b=serie[indice(f.fecha)];
    b.fallas++;
    b.perdida+=f.costo??0;
    b.sinCosto ||= f.costo==null;
  }
  return serie;
}
