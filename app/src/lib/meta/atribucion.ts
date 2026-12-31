// Formatos compartidos por la web pública y el servidor. No normalizar las
// mayúsculas del clic: Meta distingue entre un identificador y otro.
export const formatoClic=/^fb\.\d{1,3}\.\d{13}\.([\w-]{1,500})$/;
export const formatoNavegador=/^fb\.\d{1,3}\.\d{13}\.\d{1,24}$/;

export function clicDeURL(params:URLSearchParams){
  const ids=params.getAll("fbclid");
  return ids.length===1 && /^[\w-]{1,500}$/.test(ids[0]) ? ids[0] : null;
}

// Solo se llama después de aceptar. No prolongar la vigencia al recargar
// ni generar un clic para visitas directas o campañas que solo tienen UTM.
export function cookieDeClic(params:URLSearchParams,previa:string|undefined,ahora:number,https:boolean){
  const clic=clicDeURL(params);
  if(!clic||formatoClic.exec(previa??"")?.[1]===clic) return null;
  return "_fbc=fb.1."+ahora+"."+clic+"; Path=/; Max-Age=7776000; SameSite=Lax"+(https?"; Secure":"");
}

// El SDK escribe _fbp de forma asíncrona. La página sigue respondiendo
// durante la espera. Si se abandona antes, aprovechar el keepalive de fetch.
export function esperarNavegador(
  leer:()=>string|undefined, permitido:()=>boolean, enviar:()=>void,
  pagina:EventTarget, cancelacion:AbortSignal,
){
  if(cancelacion.aborted||!permitido()) return;
  if(formatoNavegador.test(leer()??"")){enviar();return;}
  let vueltas=0;
  const timer=setInterval(()=>{
    if(!permitido()) cancelar();
    else if(formatoNavegador.test(leer()??"")||++vueltas>=15) terminar();
  },100);
  function cancelar(){
    clearInterval(timer);
    pagina.removeEventListener("pagehide",terminar);
    cancelacion.removeEventListener("abort",cancelar);
  }
  function terminar(){
    cancelar();
    if(!cancelacion.aborted&&permitido()) enviar();
  }
  pagina.addEventListener("pagehide",terminar);
  cancelacion.addEventListener("abort",cancelar);
}
