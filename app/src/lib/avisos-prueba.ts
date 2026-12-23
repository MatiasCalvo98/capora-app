import { z } from "zod";

const lote=z.array(z.object({id:z.uuid(),email:z.email(),etapa:z.enum(["bienvenida","vencimiento","maker"])})).max(20);
const textos={
  bienvenida:["Tu taller ya está en Capora","Empezá con una pieza que ya vendiste. Cargá material, tiempo y precio para ver cuánto te quedó por hora. Tenés 14 días de Pro desde el alta, sin tarjeta.","/calculadora"],
  vencimiento:["Tu prueba de Pro está por terminar","Si no contratás Pro vas a seguir en Maker gratis, sin cargos. Vas a conservar tus datos. Podés consultar el vencimiento y los límites en Mi plan.","/plan"],
  maker:["Tu taller sigue disponible en Maker","Terminó tu prueba de Pro. Tu historial sigue disponible. Podés seguir cotizando gratis o volver a Pro desde Mi plan.","/plan"]
} as const;

export async function entregarAvisos(datos:unknown,config:{sitio:string;desde:string;clave:string},confirmar:(id:string)=>Promise<void>){
  const base=new URL(config.sitio);
  if(base.protocol!=="https:"||!config.clave||!z.email().safeParse(config.desde).success) throw Error("Revisá la configuración de correo.");
  const lista=lote.parse(datos);
  let enviados=0;
  for(const aviso of lista){
    const [subject,cuerpo,ruta]=textos[aviso.etapa];
    try{
      const respuesta=await fetch("https://api.resend.com/emails",{
        method:"POST",signal:AbortSignal.timeout(3500),redirect:"error",
        headers:{"Content-Type":"application/json","Authorization":"Bearer "+config.clave,"Idempotency-Key":"capora/"+aviso.id},
        body:JSON.stringify({from:"Capora <"+config.desde+">",to:[aviso.email],subject,
          text:cuerpo+"\n\nAbrir Capora → "+base.origin+ruta+"\n\nPara desactivar estos avisos entrá en Mi plan → "+base.origin+"/plan"})
      });
      if(respuesta.ok && (await respuesta.json()).id){
        await confirmar(aviso.id);
        enviados++;
      }
    }catch{ /* Un error individual no impide procesar el resto del lote. */ }
    if(aviso!==lista.at(-1)) await new Promise(r=>setTimeout(r,550));
  }
  return {enviados,errores:lista.length-enviados};
}
