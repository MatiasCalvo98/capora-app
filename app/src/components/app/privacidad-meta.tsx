"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clicDeURL, cookieDeClic, esperarNavegador } from "@/lib/meta/atribucion";

const pixel=process.env.NEXT_PUBLIC_META_PIXEL_ID;
type Orden=(...args:unknown[])=>void;
type Pixel=Orden & {callMethod?:Orden; queue:unknown[][]; push:Orden; loaded:boolean; version:string};
declare global { interface Window {fbq?:Pixel; _fbq?:Pixel} }

function bloqueado(){
  return navigator.doNotTrack==="1"||("globalPrivacyControl" in navigator&&!!navigator.globalPrivacyControl);
}

function preferencia(){
  return document.cookie.match(/(?:^|; *)capora-meta=([^;]+)/)?.[1];
}

function permitido(){
  return !bloqueado() && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(preferencia()??"");
}

// El píxel incluye la URL del navegador. Evitar parámetros privados y enlaces de acceso.
function paginaSegura(){
  const url=new URL(location.href);
  return ["/","/descubri","/cotizar"].includes(url.pathname)
    && (!url.searchParams.has("fbclid")||!!clicDeURL(url.searchParams))
    && [...url.searchParams].every(([k,v])=>k==="fbclid"||(/^utm_(source|medium|campaign|content|term|id)$/.test(k)&&/^[\w.-]{1,500}$/.test(v)))
    && /^#?[a-z-]*$/.test(url.hash)
    && !/\/auth\/|token_hash=|[?&]code=/.test(document.referrer);
}

function iniciarPixel(){
  if(window.fbq) return window.fbq;
  const f:Pixel=Object.assign((...args:unknown[])=>{
    if(f.callMethod) f.callMethod(...args);
    else f.queue.push(args);
  },{push:(...args:unknown[])=>f(...args),queue:[] as unknown[][],loaded:true,version:"2.0",disablePushState:true});
  window.fbq=window._fbq=f;
  f("set","autoConfig",false,pixel);
  f("init",pixel);
  const script=document.createElement("script");
  script.async=true;
  script.referrerPolicy="no-referrer";
  script.src="https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  return f;
}

function notificar(accion:string,id?:string){
  return fetch("/descubri/meta",{method:"POST",credentials:"same-origin",referrerPolicy:"no-referrer",keepalive:true,
    headers:{"x-capora-meta":accion,...(id?{"x-capora-id":id}:{})}});
}

function detener(){
  window.fbq?.("consent","revoke");
  for(const k of ["_fbc","_fbp"]){
    for(const dominio of ["","; Domain=capora3d.com"]) document.cookie=k+"=; Max-Age=0; Path=/"+dominio;
  }
}

// Un documento nuevo evita conservar el script de terceros al salir de la web pública.
export function Salida({href,children,className}:{href:string;children:React.ReactNode;className?:string}){
  return <a href={href} className={className}>{children}</a>;
}

type Eleccion = {abrir:()=>void; ofrecer:boolean; ocupado:boolean; permitir:()=>void};
const Medicion = createContext<Eleccion|null>(null);

export function BotonCookies(){
  const eleccion=useContext(Medicion);
  return eleccion?<button type="button" className="cursor-pointer text-sm underline underline-offset-4" onClick={eleccion.abrir}>Cookies</button>:null;
}

/** Se ofrece dentro de la página, sin interrumpir la visita ni exigir una respuesta. */
export function OpcionMeta(){
  const eleccion=useContext(Medicion);
  if(!eleccion?.ofrecer) return null;
  return <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-4 text-center text-[13px] leading-5 text-ink-muted">
    <span>¿Permitís cookies publicitarias de Meta para medir visitas, registros y suscripciones?</span>
    <div className="flex items-center gap-4">
      <button type="button" className="py-1 font-semibold text-brand-text" onClick={eleccion.permitir} disabled={eleccion.ocupado}>Permitir</button>
      <button type="button" className="py-1 underline underline-offset-4" onClick={eleccion.abrir}>Preferencias</button>
    </div>
  </div>;
}

export function PreferenciasMeta({pagina,children}:{pagina?:"Portada"|"Calculadora";children?:React.ReactNode}){
  const [abierto,abrir]=useState(false);
  const [ofrecer,ofrecerPermiso]=useState(false);
  const [acepta,aceptar]=useState(false);
  const [ocupado,esperar]=useState(false);
  const [fallo,error]=useState(false);
  const [privado,privacidad]=useState(false);
  const ultima=useRef<string|null>(null);
  const visto=useRef(false);
  const pendientes=useRef<AbortController|null>(null);

  useEffect(()=>{
    if(!pixel) return;
    function actualizar(){
      privacidad(bloqueado());
      aceptar(permitido());
      ofrecerPermiso(!!pagina&&!bloqueado()&&!preferencia());
      if(!permitido()&&window.fbq){pendientes.current?.abort();detener();ultima.current=null;}
    }
    if(bloqueado()&&preferencia()&&preferencia()!=="no"){
      detener();
      void notificar("rechazar").catch(()=>{});
    }
    const canal=typeof BroadcastChannel!=="undefined"?new BroadcastChannel("capora-meta"):null;
    if(canal) canal.onmessage=actualizar;
    window.addEventListener("pageshow",actualizar);
    window.addEventListener("focus",actualizar);
    actualizar();
    return ()=>{
      canal?.close();
      window.removeEventListener("focus",actualizar);
      window.removeEventListener("pageshow",actualizar);
    };
  },[pagina]);

  useEffect(()=>{
    if(!pagina||!acepta||!permitido()||!paginaSegura()) return;
    const permiso=preferencia();
    const clic=cookieDeClic(new URLSearchParams(location.search),
      document.cookie.match(/(?:^|; *)_fbc=([^;]+)/)?.[1],Date.now(),location.protocol==="https:");
    if(clic) document.cookie=clic;
    if(!pendientes.current||pendientes.current.signal.aborted) pendientes.current=new AbortController();
    const cancelacion=pendientes.current.signal;
    const fbq=iniciarPixel();
    if(ultima.current!==pagina){
      ultima.current=pagina;
      visto.current=false;
      fbq("consent","grant");
      fbq("track","PageView");
    }
    function ver(contenido:"Planes"|"Calculadora"){
      if(visto.current||cancelacion.aborted||!permitido()||!paginaSegura()) return;
      visto.current=true;
      const id=crypto.randomUUID();
      fbq("track","ViewContent",{content_name:contenido},{eventID:id});
      esperarNavegador(
        ()=>document.cookie.match(/(?:^|; *)_fbp=([^;]+)/)?.[1],
        ()=>permitido()&&preferencia()===permiso,
        ()=>{void notificar(contenido,id).catch(()=>{});},
        window,cancelacion,
      );
    }
    if(pagina==="Calculadora"){ver(pagina);return;}
    const planes=document.getElementById("planes");
    if(!planes) return;
    const observador=new IntersectionObserver(([entrada])=>{
      if(entrada.isIntersecting) ver("Planes");
    },{threshold:0.15});
    observador.observe(planes);
    return ()=>observador.disconnect();
  },[pagina,acepta]);

  async function guardar(si:boolean){
    esperar(true);
    error(false);
    if(!si){pendientes.current?.abort();detener();aceptar(false);ultima.current=null;}
    try{
      const res=await notificar(si?"aceptar":"rechazar");
      if(!res.ok||(si?!permitido():preferencia()!=="no")) throw Error();
      aceptar(si);
      ofrecerPermiso(false);
      abrir(false);
      if(typeof BroadcastChannel!=="undefined"){
        const canal=new BroadcastChannel("capora-meta");
        canal.postMessage("cambio");
        canal.close();
      }
    }catch{error(true);abrir(true);}
    finally{esperar(false);}
  }

  if(!pixel) return children??null;
  return <Medicion.Provider value={{abrir:()=>abrir(true),ofrecer,ocupado,permitir:()=>guardar(true)}}>
    {children??<BotonCookies/>}
    {abierto&&createPortal(<aside aria-label="Cookies publicitarias" className="fixed inset-x-3 bottom-3 z-[90] mx-auto flex max-h-[80dvh] max-w-3xl flex-col gap-4 overflow-auto rounded-2xl border border-line bg-surface p-5 text-left text-ink shadow-surface sm:bottom-5 sm:flex-row sm:items-center">
      <div>
        <h2 className="flex items-center gap-2 text-[15px] font-semibold"><ShieldCheck className="text-brand-text" size={18}/> Cookies publicitarias
          <button type="button" className="ml-auto cursor-pointer p-1" aria-label="Cerrar preferencias" onClick={()=>abrir(false)}><X size={16}/></button>
        </h2>
        <p className="mt-1 text-[13px] leading-5 text-ink-muted">{privado?"Tu navegador pidió evitar el seguimiento. Respetamos esa elección.":"Con tu permiso, compartimos con Meta visitas, registros y suscripciones para medir nuestros anuncios. Podés cambiar tu decisión cuando quieras."} <Salida href="/ayuda/privacidad" className="text-brand-text underline">Privacidad</Salida></p>
        {fallo&&<p role="alert" className="mt-1 text-sm">No pudimos guardar tu elección. Volvé a intentar.</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <Button className="flex-1" size="sm" disabled={ocupado} onClick={()=>guardar(false)}>{privado?"Entendido":acepta?"Retirar permiso":"Rechazar"}</Button>
        {!privado&&<Button className="flex-1" size="sm" variant="primary" disabled={ocupado} onClick={()=>guardar(true)}>{acepta?"Mantener":"Aceptar"}</Button>}
      </div>
    </aside>,document.body)}
  </Medicion.Provider>;
}
