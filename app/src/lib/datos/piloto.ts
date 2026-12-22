import { z } from "zod";
import { precioPro, type MiPlan } from "@/lib/suscripcion";
import { habilitado } from "./suscripcion";

type Identidad={tallerId:string;usuario:{id:string;email_confirmed_at?:string;email?:string}};

// El interruptor de ventas nunca se aplica a bajas, avisos ni conciliación.
export function puedeContratar({tallerId,usuario}:Identidad,plan:MiPlan){
  if(!habilitado() || process.env.VERCEL_ENV!=="production" ||
    !usuario.email || !usuario.email_confirmed_at || !plan.duenio ||
    !z.uuid().safeParse(usuario.id).success || !z.uuid().safeParse(tallerId).success ||
    (plan.estado!=="prueba" && plan.estado!=="maker") ||
    (plan.renovacion!==null && plan.renovacion!=="pendiente" && plan.renovacion!=="cancelado")) return false;
  const inicial=plan.precio===precioPro(true) && plan.primerPago===false;
  if(process.env.CAPORA_CHECKOUT==="publico") return inicial || plan.precio===precioPro(false);
  return process.env.CAPORA_CHECKOUT==="privado" && inicial && plan.renovacion!=="cancelado" &&
    usuario.id===process.env.CAPORA_PILOTO_USUARIO_ID && tallerId===process.env.CAPORA_PILOTO_TALLER_ID;
}
