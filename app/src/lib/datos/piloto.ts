import { z } from "zod";
import { precioPro, type MiPlan } from "@/lib/suscripcion";
import { habilitado } from "./suscripcion";

type Identidad={tallerId:string;usuario:{id:string;email_confirmed_at?:string;email?:string}};

// Usar exclusivamente la sesión validada en el servidor. Cerrar nuevas altas
// no debe cortar las bajas, las devoluciones ni la conciliación de cuotas.
export function puedeContratar({tallerId,usuario}:Identidad,plan:MiPlan){
  return habilitado() && process.env.VERCEL_ENV==="production" &&
    process.env.CAPORA_CHECKOUT==="privado" &&
    !!usuario.email && !!usuario.email_confirmed_at && plan.duenio &&
    z.uuid().safeParse(usuario.id).success && usuario.id===process.env.CAPORA_PILOTO_USUARIO_ID &&
    z.uuid().safeParse(tallerId).success && tallerId===process.env.CAPORA_PILOTO_TALLER_ID &&
    plan.precio===precioPro(true) && plan.primerPago===false &&
    (plan.estado==="prueba"||plan.estado==="maker") &&
    (plan.renovacion===null||plan.renovacion==="pendiente");
}
