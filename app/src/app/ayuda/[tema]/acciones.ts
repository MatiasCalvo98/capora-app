"use server";

import { z } from "zod";
import { servicioAtencion } from "@/lib/datos/atencion";

export async function solicitar(_: {codigo?:string;error?:string},form:FormData):Promise<{codigo?:string;error?:string}>{
  const correo=z.email().max(254).safeParse(String(form.get("correo")??"").trim().toLowerCase());
  const tipo=z.enum(["baja","arrepentimiento"]).safeParse(form.get("tipo"));
  if(!correo.success||!tipo.success) return {error:"Revisá el correo de tu cuenta."};
  try{
    const {data,error}=await servicioAtencion().rpc("solicitar_plan",{email:correo.data,tipo_pedido:tipo.data});
    if(!error&&z.uuid().safeParse(data).success) return {codigo:String(data)};
  }catch{}
  return {error:"No pudimos registrar la solicitud. Reintentá más tarde o escribinos por soporte."};
}
