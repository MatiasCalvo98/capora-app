"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exito, fallo, falloBase, type Resultado } from "@/lib/acciones";
import { sesion } from "@/lib/datos/leer";
import { leerCantidad } from "@/lib/inventario";
import { montoCentavos } from "@/lib/pedidos";

const n=z.number().nonnegative().lt(1e12);
const motivo=z.string().trim().min(1).max(300);
const lineas=z.array(z.object({insumo:z.uuid(),cantidad:n})).max(500);
const esquema=z.discriminatedUnion("accion",[
  z.object({accion:z.literal("alta"),insumo:z.uuid(),cantidad:n,minimo:n}),
  z.object({accion:z.literal("minimo"),insumo:z.uuid(),minimo:n}),
  z.object({accion:z.literal("compra"),insumo:z.uuid(),cantidad:n.positive(),precio:z.int().positive().nullable()}),
  z.object({accion:z.literal("ajuste"),insumo:z.uuid(),cantidad:z.number().refine(v=>v!==0),motivo}),
  z.object({accion:z.literal("consumo"),pedido:z.uuid(),materiales:lineas.min(1)}),
  z.object({accion:z.literal("falla"),pedido:z.uuid(),materiales:lineas,impresora:z.uuid().nullable(),
    minutos:z.int().min(0).max(525600),motivo,reimprimir:z.boolean()}),
]);
const textos={
  alta:"Inventario activado.",minimo:"Mínimo actualizado.",compra:"Compra registrada.",
  ajuste:"Stock ajustado.",falla:"Falla registrada. El consumo final se confirma aparte.",consumo:"Consumo confirmado.",
};

export async function registrar(accion:keyof typeof textos,id:string,clave:string,_:Resultado,form:FormData):Promise<Resultado>{
  if(!z.uuid().safeParse(clave).success) return fallo("Actualizá la página y volvé a intentar.");
  const materiales=Array.from(form.entries()).filter(([k,v])=>k.startsWith("uso-") && String(v).trim()!=="")
    .map(([k,v])=>({insumo:k.slice(4),cantidad:leerCantidad(v)}));
  const precio=String(form.get("precio")??"").trim();
  const datos=esquema.safeParse({accion,insumo:id,pedido:id,materiales,
    cantidad:leerCantidad(form.get("cantidad")),minimo:leerCantidad(form.get("minimo")),
    precio:precio?montoCentavos(precio):null,motivo:form.get("motivo"),
    minutos:leerCantidad(form.get("minutos")||"0"),impresora:form.get("impresora")||null,reimprimir:form.get("reimprimir")==="si"});
  if(accion==="compra" && precio && !montoCentavos(precio)) return fallo("Revisá el precio de la presentación.");
  if(!datos.success) return fallo("Revisá los campos. Usá hasta tres decimales para las cantidades.");
  const d=datos.data;
  if(d.accion==="falla"){
    if(d.minutos && !d.impresora) return fallo("Elegí la impresora para calcular el tiempo perdido.");
    if(!d.minutos && !d.materiales.some(l=>l.cantidad>0)) return fallo("Cargá los minutos o el material perdido.");
  }
  const {supabase,tallerId}=await sesion();
  const {error}=await supabase.rpc("operar_inventario",{p_taller:tallerId,p_datos:{...d,clave}});
  if(error) return falloBase(error);
  revalidatePath("/","layout");
  return exito(textos[accion]);
}
