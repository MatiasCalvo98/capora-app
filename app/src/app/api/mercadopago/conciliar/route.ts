import { timingSafeEqual } from "node:crypto";
import { revisarLote, revisarReintegros } from "@/lib/datos/conciliar";
import { habilitado } from "@/lib/datos/suscripcion";
import { medirSuscripciones } from "@/lib/meta/servidor";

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
  medirSuscripciones();
  const totales={revisados:0,acreditados:0,pagosRevisados:0,reintegrados:0,revision:0,errores:0};
  async function pendientes(){
    for(let i=0;i<20&&Date.now()<hasta;i++){
      const lote=await revisarLote(null);
      totales.revisados+=lote.total;
      totales.acreditados+=lote.acreditado;
      totales.revision+=lote.revision;
      totales.errores+=lote.error;
      if(lote.total<5) break;
    }
  }
  async function cobrados(){
    for(let i=0;i<20&&Date.now()<hasta;i++){
      const lote=await revisarReintegros();
      totales.pagosRevisados+=lote.total;
      totales.reintegrados+=lote.reintegrado;
      totales.revision+=lote.revision;
      totales.errores+=lote.error;
      if(lote.total<5) break;
    }
  }
  // Una interrupción en las altas no debe bloquear las devoluciones ni viceversa.
  for(const tarea of await Promise.allSettled([pendientes(),cobrados()])){
    if(tarea.status==="rejected") totales.errores++;
  }
  return Response.json(totales,{status:totales.errores?503:200,headers:{"Cache-Control":"no-store"}});
}
