import {timingSafeEqual} from "node:crypto";
import {servicioAtencion} from "@/lib/datos/atencion";
import {entregarAvisos} from "@/lib/avisos-prueba";
export const maxDuration=120;

export async function GET(request:Request){
  const recibido=Buffer.from(request.headers.get("authorization")??"");
  const {CRON_SECRET:secreto,CAPORA_SITIO:sitio,CAPORA_REMITENTE:desde,RESEND_API_KEY:clave}=process.env;
  if(process.env.VERCEL_ENV!=="production"||process.env.CAPORA_AVISOS!=="activos"||
    !secreto||secreto.length<16||!sitio||!desde||!clave)return new Response(null,{status:404});
  const esperado=Buffer.from("Bearer "+secreto);
  if(recibido.length!==esperado.length||!timingSafeEqual(recibido,esperado))return new Response(null,{status:401});
  try{
    const tomar=async(confirmar:string|null)=>{
      const {data,error}=await servicioAtencion().rpc("correos_plan",{confirmar});
      if(error)throw Error("No se pudo actualizar la cola.");
      return data;
    };
    const resultado=await entregarAvisos(await tomar(null),{sitio,desde,clave},async id=>{await tomar(id)});
    return Response.json(resultado,{status:resultado.errores?503:200,headers:{"Cache-Control":"no-store"}});
  }catch{return new Response(null,{status:503})}
}
