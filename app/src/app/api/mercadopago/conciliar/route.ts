import { timingSafeEqual } from "node:crypto";
import { revisarLote } from "@/lib/datos/conciliar";
import { habilitado } from "@/lib/datos/suscripcion";

export const maxDuration=120;

export async function GET(request:Request){
  // Con Cache Components, leer la petición antes de cualquier salida evita
  // prerenderizar un 404 cuando la compilación no recibe secretos.
  const recibido=Buffer.from(request.headers.get("authorization")??"");
  const secreto=process.env.CRON_SECRET;
  if(!secreto||secreto.length<16||!habilitado()) return new Response(null,{status:404});
  const esperado=Buffer.from("Bearer "+secreto);
  if(recibido.length!==esperado.length||!timingSafeEqual(recibido,esperado))
    return new Response(null,{status:401});

  const hasta=Date.now()+55_000;
  const totales={revisados:0,acreditados:0,revision:0,errores:0};
  try{
    for(let i=0;i<20&&Date.now()<hasta;i++){
      const lote=await revisarLote(null);
      totales.revisados+=lote.total;
      totales.acreditados+=lote.acreditado;
      totales.revision+=lote.revision;
      totales.errores+=lote.error;
      if(lote.total<5) break;
    }
  }catch{totales.errores++}
  return Response.json(totales,{status:totales.errores?503:200,headers:{"Cache-Control":"no-store"}});
}
