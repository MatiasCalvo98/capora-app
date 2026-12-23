import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/supabase/env";
import { esPreview } from "./suscripcion";

export function soporte(){
  const numero=process.env.CAPORA_WHATSAPP?.replace(/^\+/,"");
  return numero && /^[1-9]\d{7,14}$/.test(numero) ? "https://wa.me/"+numero : null;
}

// La recepción de solicitudes sigue disponible aunque se cierren las altas.
export function servicioAtencion(){
  const local=esPreview() && !process.env.VERCEL_ENV;
  const clave=local?process.env.CAPORA_CLAVE_SERVICIO_LOCAL:process.env.CAPORA_SERVICE_KEY;
  if(!supabaseUrl || !clave || (!local && (process.env.VERCEL_ENV!=="production" || !supabaseUrl.startsWith("https://"))))
    throw Error("Atención sin configurar");
  return createClient(supabaseUrl,clave,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
