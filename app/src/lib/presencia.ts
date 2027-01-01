import { z } from "zod";

export const secciones = {
  portada:"Portada", cotizar:"Calculadora pública", ingresar:"Ingreso", registro:"Registro",
  inicio:"Inicio del taller", calculadora:"Calculadora", catalogo:"Catálogo", tienda:"Tienda",
  clientes:"Clientes", presupuestos:"Presupuestos", pedidos:"Pedidos", produccion:"Producción",
  insumos:"Insumos", rentabilidad:"Rentabilidad", plan:"Mi plan", ajustes:"Ajustes", empezar:"Primeros pasos",
} as const;
export type SeccionViva = keyof typeof secciones;
export const publicas = new Set<string>(["portada","cotizar","registro","ingresar"]);
export function seccionDe(ruta:string) {
  const parte=ruta.split("/")[1] || "inicio";
  return Object.hasOwn(secciones,parte) ? parte as SeccionViva : null;
}
export const etiquetaViva = z.string().regex(/^[a-zA-Z0-9_-]{1,48}$/).refine(v=>!/[0-9]{8}/.test(v)).nullable().catch(null);
export const seccionValida = z.enum(Object.keys(secciones) as [SeccionViva,...SeccionViva[]]);

// La aproximación se hace antes de mandar la señal a la base. Sin geolocalización del dispositivo.
export function zona(h:Headers){
  const pais=h.get("x-vercel-ip-country");
  if(!pais || !/^[A-Z]{2}$/.test(pais)) return {};
  function redondear(k:string,tope:number){
    const valor=h.get("x-vercel-ip-"+k);
    return valor?.trim() && Math.abs(Number(valor))<=tope ? 2*Math.round(Number(valor)/2) : null;
  }
  const lat=redondear("latitude",90),lon=redondear("longitude",180);
  return lat===null||lon===null ? {pais} : {pais,lat,lon};
}

export type EstadoVivo={estado:"en linea"|"inactivo"|"desconectado";fecha:string};
export type DirectorioVivo=Record<string,EstadoVivo>;
export type Zona={pais:string|null;lat:number|null;lon:number|null;n:number};
export type Vivo={
  fecha:string; conectados:number; visitantes:number; inactivos:number; talleres:number;
  checkout:number; altas:number; pagos:number; ultimaAlta:string|null; ultimoPago:string|null;
  secciones:Partial<Record<SeccionViva,number>>;
  mapa:Zona[];
  fuentes:{origen:string|null;campana:string|null;anuncio:string|null;n:number}[];
  actividad:{tipo:string;nombre:string|null;fecha:string}[];
};
export function permiteMedir(n:{doNotTrack:string|null;globalPrivacyControl?:unknown}){
  return n.doNotTrack!=="1"&&!n.globalPrivacyControl;
}
export function tiempo(iso:string,ahora:number){
  const s=Math.max(0,Math.floor((ahora-Date.parse(iso))/1000));
  if(s<5)return "Ahora";
  if(s<60)return "Hace "+s+" s";
  return "Hace "+(s<3600?Math.floor(s/60)+" min":Math.floor(s/3600)+" h");
}
