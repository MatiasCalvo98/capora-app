import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enviar, eventoMeta, visitante } from "@/lib/meta/eventos";
import { opcional, revocar } from "@/lib/meta/servidor";

// La única conversión pública aceptada del navegador es una vista de contenido.
const vistos=new Map<string,number>();
let minuto=-1;
function admitir(h:Headers){
  const ahora=Math.floor(Date.now()/60000);
  if(ahora!==minuto){vistos.clear();minuto=ahora;}
  const red=h.get("x-vercel-forwarded-for")??"local";
  const total=vistos.get(red)??0;
  if(total>=20||vistos.size>=1500) return false;
  vistos.set(red,total+1);
  return true;
}

export async function POST(request:NextRequest){
  const h=request.headers;
  if(h.get("sec-fetch-site")!=="same-origin") return new Response(null,{status:403});
  const cookie=(k:string)=>request.cookies.get(k)?.value;
  const accion=h.get("x-capora-meta");
  const respuesta=new NextResponse(null,{status:204,headers:{"Cache-Control":"no-store"}});
  if(accion==="aceptar"||accion==="rechazar"){
    const previo=cookie("capora-meta");
    const aceptar=accion==="aceptar"&&h.get("dnt")!=="1"&&h.get("sec-gpc")!=="1";
    const opciones={path:"/",sameSite:"lax",secure:process.env.NODE_ENV==="production"} as const;
    const retirar=cookie("capora-meta-retiro")||(!aceptar&&previo!=="no"?previo:undefined);
    if(retirar){
      try{
        await revocar(retirar);
        respuesta.cookies.delete("capora-meta-retiro");
      }catch{
        // El navegador debe dejar de medir aun si la base está temporalmente caída.
        const fallo=new NextResponse(null,{status:503});
        fallo.cookies.set("capora-meta","no",{...opciones,maxAge:180*86400});
        fallo.cookies.set("capora-meta-retiro",retirar,{...opciones,httpOnly:true,maxAge:48*3600});
        return fallo;
      }
    }
    respuesta.cookies.set("capora-meta",aceptar?(z.uuid().safeParse(previo).data??crypto.randomUUID()):"no",
      {...opciones,maxAge:180*86400});
    return respuesta;
  }
  const id=z.uuid().safeParse(h.get("x-capora-id"));
  if(!id.success || (accion!=="Planes" && accion!=="Calculadora")) return new Response(null,{status:400});
  const visita=visitante(h,cookie);
  if(visita && admitir(h)) opcional(()=>enviar([
    eventoMeta({nombre:"ViewContent",contenido:accion},id.data,visita.datos),
  ]));
  return respuesta;
}
