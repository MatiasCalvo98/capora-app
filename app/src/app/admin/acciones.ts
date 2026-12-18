"use server";

import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Medicion, Gasto } from "@/lib/crecimiento";
import { acciones, type Accion, type Lista, type Resumen, type Detalle } from "./datos";

const periodo=z.union([z.literal(7),z.literal(30),z.literal(90)]);
const destino=z.union([z.strictObject({usuario:z.guid()}),z.strictObject({taller:z.guid()})]);

// La propia RPC comprueba la identidad, el permiso y el segundo factor en cada operación.
async function consultar<T>(d:object):Promise<T|null>{
  const db=await crearClienteServidor();
  const {data,error}=await db.rpc("panel_admin",{d});
  return error?null:data;
}

export async function resumen(dias:number){
  return consultar<Resumen>({dias:periodo.parse(dias)});
}

export async function crecimiento(dias:number):Promise<Medicion|null>{
  const db=await crearClienteServidor();
  const {data,error}=await db.rpc("crecimiento_admin",{d:{dias:periodo.parse(dias)}});
  return error?null:data;
}

const etiqueta=z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{1,48}$/).refine(v=>!/[0-9]{8}/.test(v));
export async function invertir(gasto:Gasto,solicitud:string){
  const valido=z.strictObject({
    origen:etiqueta,medio:etiqueta,campana:etiqueta,anuncio:etiqueta,
    dia:z.iso.date(),pesos:z.int().min(0).max(1000000000),solicitud:z.uuid(),
  }).safeParse({...gasto,solicitud});
  if(!valido.success)return false;
  const db=await crearClienteServidor();
  const {data,error}=await db.rpc("crecimiento_admin",{d:{...valido.data,accion:"inversion"}});
  return !error&&data===true;
}
export async function listar(vista:string,pagina:number,buscar:string,filtro:string,dias:number){
  return consultar<Lista>(z.object({
    vista:z.enum(["usuarios","talleres","auditoria"]),pagina:z.int().min(0).max(1000000),
    buscar:z.string().trim().max(90),filtro:z.string().max(30),dias:periodo,
  }).parse({vista,pagina,buscar,filtro,dias}));
}
export async function detalle(id:{taller:string}|{usuario:string},dias:number){
  return consultar<Detalle>({vista:"detalle",...destino.parse(id),dias:periodo.parse(dias)});
}
export async function cambiar(id:{taller:string}|{usuario:string},accion:Accion,solicitud:string,motivo:string,dias:number){
  const datos=z.object({
    accion:z.enum(Object.keys(acciones) as Accion[]),solicitud:z.uuid(),motivo:z.string().trim().min(5).max(240),
    dias:z.int().min(1).max(365),
  }).safeParse({accion,solicitud,motivo,dias});
  if(!datos.success) return false;
  return (await consultar<boolean>({...destino.parse(id),...datos.data}))===true;
}
