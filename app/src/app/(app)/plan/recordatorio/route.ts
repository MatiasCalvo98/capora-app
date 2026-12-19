import { leerPlan } from "@/lib/datos/suscripcion";

const instante=(fecha:Date)=>fecha.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");

export async function GET(){
  const plan=await leerPlan();
  if(!plan.hasta||plan.estado!=="prueba"||plan.renovacion==="pendiente")return new Response(null,{status:404});
  const fin=new Date(plan.hasta);
  const lineas=[
    "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Capora//Taller//ES",
    "BEGIN:VEVENT","UID:prueba-"+instante(fin)+"@capora","DTSTAMP:"+instante(new Date()),
    "DTSTART:"+instante(fin),"DTEND:"+instante(new Date(fin.getTime()+900000)),
    "SUMMARY:Fin de tu prueba de Capora Pro","DESCRIPTION:Seguís en Maker gratis. Revisá Mi plan para continuar con Pro.",
    "BEGIN:VALARM","TRIGGER:-P1D","ACTION:DISPLAY","DESCRIPTION:Mañana termina tu prueba de Capora Pro",
    "END:VALARM","END:VEVENT","END:VCALENDAR","",
  ];
  return new Response(lineas.join("\r\n"),{headers:{
    "Content-Type":"text/calendar; charset=utf-8","Content-Disposition":'attachment; filename="capora-pro.ics"',
    "Cache-Control":"private, no-store",
  }});
}
