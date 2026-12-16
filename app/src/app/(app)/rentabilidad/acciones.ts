"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exito, fallo, falloBase, type Resultado } from "@/lib/acciones";
import { sesion } from "@/lib/datos/leer";
import { categorias, claves, type Cargos } from "@/lib/rentabilidad";
import { aPesos } from "@/lib/numeros";
import { montoCentavos } from "@/lib/pedidos";

const texto=(d:FormData,k:string)=>String(d.get(k)??"").trim();
const fecha=(v:string)=>z.iso.date().safeParse(v).success && v>="2000-01-01" && v<="2100-12-31";
const idValido=(id:string)=>z.uuid().safeParse(id).success;
function importe(v:string){
  if(/^0([,.]0{1,2})?$/.test(v)) return 0;
  const n=montoCentavos(v);
  return n!=null && n<=1e12 ? n : null;
}

export async function guardarResultado(id:string,editar:boolean,_:Resultado,d:FormData):Promise<Resultado>{
  const impresora=texto(d,"impresora");
  const materiales=importe(texto(d,"materiales"));
  const minutos=texto(d,"minutos"), manual=texto(d,"manual");
  if(!idValido(id) || (impresora && !idValido(impresora))) return fallo("Revisá el pedido y la impresora.");
  if(materiales==null || ![minutos,manual].every(n=>/^\d+$/.test(n)&&Number(n)<=525600))
    return fallo("Completá el costo de materiales y los minutos enteros. Usá 0 cuando corresponda.");
  if(Number(minutos)>0 && !impresora) return fallo("Elegí la impresora usada.");
  const cargos:Partial<Cargos>={};
  for(const k of claves){
    const valor=texto(d,k);
    if(!valor) continue;
    const n=importe(valor);
    if(n==null) return fallo("Revisá los importes del canal. Usá hasta dos decimales.");
    cargos[k]=aPesos(n);
  }
  const {supabase,tallerId}=await sesion();
  const valores={impresora_id:impresora||null,manual:Number(manual),minutos:Number(minutos),materiales_centavos:materiales,cargos};
  const tabla=supabase.from("pedido_resultados");
  const q=editar ? tabla.update(valores).eq("pedido_id",id).eq("taller_id",tallerId)
    : tabla.insert({...valores,pedido_id:id,taller_id:tallerId});
  const {data,error}=await q.select("pedido_id").single();
  if(error || !data) return falloBase(error);
  revalidatePath("/","layout");
  return exito("Costos guardados.");
}

export async function nuevoGasto(_:Resultado,d:FormData):Promise<Resultado>{
  const categoria=texto(d,"categoria"), detalle=texto(d,"detalle"), inicio=texto(d,"fecha"), id=texto(d,"id");
  const monto=importe(texto(d,"monto"));
  if(!idValido(id)||!categorias.includes(categoria)||!detalle||detalle.length>120||!fecha(inicio)||!monto)
    return fallo("Revisá la fecha, el concepto y el importe del gasto.");
  const {supabase,tallerId}=await sesion();
  const {error}=await supabase.from("gastos_taller").insert({taller_id:tallerId,id,categoria,detalle,
    monto_centavos:monto,fecha:inicio,mensual:d.has("mensual")});
  if(error) return falloBase(error);
  revalidatePath("/","layout");
  return exito("Gasto registrado.");
}

export async function cerrarGasto(id:string,anular:boolean,_:Resultado,d:FormData):Promise<Resultado>{
  const hasta=texto(d,"hasta");
  if(!idValido(id)||(!anular && !fecha(hasta))) return fallo("Revisá la fecha de fin.");
  const {supabase,tallerId}=await sesion();
  const {error,data}=await supabase.from("gastos_taller").update(anular?{anulado:true}:{hasta})
    .eq("taller_id",tallerId).eq("id",id).eq("anulado",false).select("id").single();
  if(error||!data) return falloBase(error);
  revalidatePath("/","layout");
  return exito("Gasto actualizado.");
}
