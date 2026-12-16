import { cache } from "react";
import { hoyAR } from "../format";
import { disponibilidad, resumenMes, type Reserva } from "../inventario";
import { leerInsumos, sesion } from "./leer";

type Existencia = { insumo_id:string; fisico:number; minimo:number };
type ReservaDB = Reserva & { id:string; insumo_id:string; activa:boolean; liberada_at:string | null };
type Movimiento = { id:string; insumo_id:string; fecha_at:string; tipo:string; cantidad:number; motivo:string|null;
  pedido_id:string|null; falla_id:string|null; costo_centavos:number|null };
type Falla = { id:string; motivo:string; impresora_id:string|null; pedido_id:string|null; minutos_perdidos:number;
  gramos_perdidos:number; costo_centavos:number|null; ocurrio_at:string; reimprimir:boolean|null };

type Tablas = { existencias:Existencia; reservas_stock:ReservaDB; movimientos_stock:Movimiento; fallas:Falla };
export async function filas<T extends keyof Tablas>(tabla:T, filtros:Record<string,string|boolean>={}, desde?:string) {
  const {supabase,tallerId}=await sesion();
  const lista:Tablas[T][]=[];
  for (let inicio=0; ; inicio+=500) {
    let q=supabase.from(tabla).select("*").eq("taller_id",tallerId);
    for(const [k,v] of Object.entries(filtros)) q=q.eq(k,v);
    if(desde) q=q.gte(tabla==="fallas"?"ocurrio_at":"fecha_at",desde);
    const {data,error}=await q.order(tabla==="existencias"?"insumo_id":"id").range(inicio,inicio+499);
    if(error) throw error;
    lista.push(...data as unknown as Tablas[T][]);
    if(data.length<500) return lista;
  }
}

export const leerInventario = cache(async () => {
  const [insumos,existencias,reservas]=await Promise.all([leerInsumos(true),filas("existencias"),filas("reservas_stock",{activa:true})]);
  const porId=new Map(insumos.map(i=>[i.id,i]));
  const porMaterial=new Map<string,ReservaDB[]>();
  for(const r of reservas) {
    if(!porMaterial.has(r.insumo_id)) porMaterial.set(r.insumo_id,[]);
    porMaterial.get(r.insumo_id)!.push(r);
  }
  const materiales=existencias.flatMap(e=>{
    const i=porId.get(e.insumo_id);
    if(!i?.activo) return [];
    const pendientes=porMaterial.get(i.id)??[];
    return [{i, pendientes, ...disponibilidad(Number(e.fisico),Number(e.minimo),pendientes)}];
  }).sort((a,b)=>a.i.nombre.localeCompare(b.i.nombre,"es"));
  const faltantes=new Set(materiales.flatMap(m=>Object.keys(m.faltantes)));
  return {materiales,faltantes,porId,stock:new Map(materiales.map(m=>[m.i.id,m])),
    bajos:materiales.filter(m=>m.bajo), sinPrecio:materiales.filter(m=>m.fisico>0 && m.i.precioUnidad==null).length,
    valor:materiales.reduce((a,m)=>a+m.fisico*(m.i.precioUnidad??0),0)};
});
export type Inventario=Awaited<ReturnType<typeof leerInventario>>;
export type SaldoStock=Inventario["materiales"][number];

export async function historiaInsumo(insumo_id:string){
  const [movs,reservas]=await Promise.all([filas("movimientos_stock",{insumo_id}),filas("reservas_stock",{insumo_id})]);
  return [
    ...movs.map(m=>({id:m.id,fecha:m.fecha_at,tipo:m.tipo,cantidad:Number(m.cantidad),motivo:m.motivo,pedido:m.pedido_id})),
    ...reservas.flatMap(r=>[
      {id:r.id,fecha:r.creada_at,tipo:"reserva",cantidad:Number(r.cantidad),motivo:null,pedido:r.pedido_id},
      ...(r.liberada_at?[{id:r.id+"-fin",fecha:r.liberada_at,tipo:"liberación",cantidad:Number(r.cantidad),motivo:null,pedido:r.pedido_id}]:[]),
    ]),
  ].sort((a,b)=>Date.parse(b.fecha)-Date.parse(a.fecha));
}
export async function historiaPedido(pedido_id:string){
  const [movs,fallas]=await Promise.all([filas("movimientos_stock",{pedido_id}),filas("fallas",{pedido_id})]);
  return {movs,fallas:fallas.sort((a,b)=>Date.parse(b.ocurrio_at)-Date.parse(a.ocurrio_at))};
}
export async function inventarioMes(){
  const desde=hoyAR().slice(0,7)+"-01T00:00:00-03:00";
  const [inv,movs,fallas]=await Promise.all([leerInventario(),filas("movimientos_stock",{},desde),filas("fallas",{},desde)]);
  const ids=new Set([...inv.porId.values()].filter(i=>i.tipo==="filamento"&&i.unidad==="g").map(i=>i.id));
  return {...inv, ...resumenMes(movs,fallas,ids),fallas};
}
