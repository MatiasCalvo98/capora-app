import { createHmac, randomBytes } from "node:crypto";

// Freno temprano por instancia. Cada canal tiene su propio contador por origen.
const origenes=new Map<string,number>();
let minuto=-1;
let clave:Buffer;
export function admitir(headers:Headers,sesion:string,canal="metricas"){
  const ahora=Math.floor(Date.now()/60000);
  if(minuto!==ahora){
    minuto=ahora;
    clave=randomBytes(32);
    origenes.clear();
  }
  const red=process.env.VERCEL==="1"?headers.get("x-vercel-forwarded-for"):null;
  const id=createHmac("sha256",clave).update(canal+":"+(red||sesion)).digest("hex");
  const n=origenes.get(id)??0;
  if(n>=(canal==="presencia"?120:30)||(!n&&origenes.size>=1500)) return false;
  origenes.set(id,n+1);
  return true;
}
