"use server";

import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/server";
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
