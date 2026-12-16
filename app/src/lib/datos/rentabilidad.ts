import { cache } from "react";
import { aPesos } from "../numeros";
import { fechaAR, resultado, resumen, type Gasto, type Periodo, type Registro } from "../rentabilidad";
import type { Pedido } from "../pedidos";
import { sesion } from "./leer";
import { leerPedidos } from "./pedidos";
import { filas } from "./inventario";

type RegistroDB = { pedido_id:string; materiales_centavos:number; minutos:number; manual:number;
  impresora_id:string|null; energia_hora:number; desgaste_hora:number; trabajo_hora:number; cargos:Registro["cargos"] };
type GastoDB = Omit<Gasto,"monto"> & {monto_centavos:number};

async function leer(tabla:"gastos_taller"|"pedido_resultados", pedido?:string) {
  const {supabase,tallerId} = await sesion();
  const lista = [];
  for(let i=0;;i+=500) {
    let q = supabase.from(tabla).select("*").eq("taller_id",tallerId);
    if(tabla==="gastos_taller") q=q.eq("anulado",false);
    if(pedido) q=q.eq("pedido_id",pedido);
    const {data,error}=await q.order(tabla==="gastos_taller"?"id":"pedido_id").range(i,i+499);
    if(error) throw error;
    lista.push(...data);
    if(data.length<500) return lista;
  }
}

function agrupar<T extends {pedido_id:string|null}>(lista:T[]) {
  const grupos = new Map<string,T[]>();
  for(const x of lista) if(x.pedido_id) {
    if(!grupos.has(x.pedido_id)) grupos.set(x.pedido_id,[]);
    grupos.get(x.pedido_id)!.push(x);
  }
  return grupos;
}

async function resultados(pedidos:Pedido[], id?:string) {
  const filtro:Record<string,string> = id ? {pedido_id:id} : {};
  const [registros,movs,fallas] = await Promise.all([leer("pedido_resultados",id),
    filas("movimientos_stock",{...filtro,tipo:"consumo"}),filas("fallas",filtro)]);
  const consumos=agrupar(movs), incidentes=agrupar(fallas);
  const porPedido=new Map((registros as RegistroDB[]).map(r=>[r.pedido_id,r]));
  const lista=pedidos.map(p=>{
    const r=porPedido.get(p.id);
    const usados=consumos.get(p.id);
    const consumo=usados?.every(m=>m.costo_centavos!=null)
      ? aPesos(usados.reduce((s,m)=>s+Number(m.costo_centavos),0)) : null;
    return resultado(p,r ? {materiales:aPesos(r.materiales_centavos),minutos:r.minutos,manual:r.manual,
      impresora:r.impresora_id,energiaHora:aPesos(r.energia_hora),desgasteHora:aPesos(r.desgaste_hora),
      trabajoHora:aPesos(r.trabajo_hora),cargos:r.cargos} : null,
      (incidentes.get(p.id)??[]).map(f=>({costo:f.costo_centavos==null?null:aPesos(f.costo_centavos),minutos:f.minutos_perdidos})),consumo);
  });
  return {lista,fallas:fallas.map(f=>({fecha:fechaAR(f.ocurrio_at),costo:f.costo_centavos==null?null:aPesos(f.costo_centavos)}))};
}

export async function resultadoPedido(p:Pedido) {
  return (await resultados([p],p.id)).lista[0];
}

// Cobros pertenece al taller por pedido. Acotar la URL de PostgREST y paginar incluso dentro del lote.
async function pagos(pedidos:Pedido[],desde:string){
  const {supabase}=await sesion();
  const lista=[];
  for(let j=0;j<pedidos.length;j+=50) {
    const ids=pedidos.slice(j,j+50).map(p=>p.id);
    for(let i=0;;i+=500) {
      const {data,error}=await supabase.from("cobros").select("fecha,monto_centavos,anulado_at")
        .in("pedido_id",ids).gte("fecha",desde).order("id").range(i,i+499);
      if(error) throw error;
      lista.push(...data.map(x=>({fecha:x.fecha,monto:aPesos(x.monto_centavos),anulado:x.anulado_at})));
      if(data.length<500) break;
    }
  }
  return lista;
}

const base = cache(async()=>{
  const pedidos = await leerPedidos();
  const [datos,filas]=await Promise.all([resultados(pedidos),leer("gastos_taller")]);
  const gastos:Gasto[]=(filas as GastoDB[]).map(g=>({...g,monto:aPesos(g.monto_centavos)})).sort((a,b)=>b.fecha.localeCompare(a.fecha));
  return {...datos,gastos,pedidos};
});

export async function informe(rango:Periodo, incluirCobros=true){
  const {lista,fallas,gastos,pedidos}=await base();
  return {...resumen(lista,incluirCobros ? await pagos(pedidos,rango.desde) : [],gastos,rango),fallas,gastos};
}
