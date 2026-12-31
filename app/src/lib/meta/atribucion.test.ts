import {afterEach, beforeEach, expect, it, vi} from "vitest";
import {cookieDeClic,esperarNavegador} from "./atribucion";
import {eventoMeta,visitante} from "./eventos";

const ahora=1798563586210;
const params=new URLSearchParams("utm_source=meta&fbclid=ABC_123-Z");
const previa="fb.1.1700000000000.ABC_123-Z";

it.each(["","utm_source=facebook","fbclid=","fbclid=primero&fbclid=segundo",
  "fbclid=prueba%3Bmal","fbclid=correo%40mail.com","fbclid=bad%0A","fbclid="+"a".repeat(501)])(
  "no inventa clics ni guarda valores ambiguos o privados (%#)",query=>{
    expect(cookieDeClic(new URLSearchParams(query),previa,ahora,true)).toBeNull();
  });

it("el mismo clic conserva su antigüedad y un clic nuevo reemplaza al anterior",()=>{
  expect(cookieDeClic(params,previa,ahora,true)).toBeNull();
  for(const anterior of [undefined,"invalido",previa.toLowerCase()]){
    expect(cookieDeClic(params,anterior,ahora,true)).toBe(
      "_fbc=fb.1.1798563586210.ABC_123-Z; Path=/; Max-Age=7776000; SameSite=Lax; Secure");
  }
});

beforeEach(()=>{vi.useFakeTimers();});
afterEach(()=>{vi.useRealTimers();});

function vista(fbp?:string){
  const pagina=new EventTarget(), control=new AbortController();
  const jar:Record<string,string|undefined>={
    "capora-meta":crypto.randomUUID(),
    _fbc:cookieDeClic(params,undefined,ahora,true)!.split(";")[0].slice(5),
    _fbp:fbp,
  };
  let permiso=true;
  const id=crypto.randomUUID();
  const enviar=vi.fn(()=>{
    const visita=visitante(new Headers({"user-agent":"prueba"}),k=>jar[k]);
    return eventoMeta({nombre:"ViewContent",contenido:"Calculadora"},id,visita!.datos);
  });
  esperarNavegador(()=>jar._fbp,()=>permiso,enviar,pagina,control.signal);
  return {jar,id,enviar,salir:()=>pagina.dispatchEvent(new Event("pagehide")),
    revocar:()=>control.abort(),bloquear:()=>{permiso=false;}};
}

it("espera al Pixel lento y conserva en CAPI el identificador del evento del navegador",()=>{
  const v=vista();
  vi.advanceTimersByTime(300);
  expect(v.enviar).not.toHaveBeenCalled();
  v.jar._fbp="fb.1.1798563586210.123456789";
  vi.advanceTimersByTime(100);
  v.salir();
  vi.advanceTimersByTime(2000);
  expect(v.enviar).toHaveBeenCalledTimes(1);
  expect(v.enviar.mock.results[0].value).toMatchObject({event_id:v.id,event_name:"ViewContent",
    user_data:{fbc:"fb.1.1798563586210.ABC_123-Z",fbp:v.jar._fbp}});
  expect(vi.getTimerCount()).toBe(0);
});

it("con una cookie válida ya disponible envía inmediatamente",()=>{
  const v=vista("fb.1.1700000000000.123");
  expect(v.enviar).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it.each(["salida","timeout"])("si el Pixel no responde, envía una vez sin inventar fbp tras %s",modo=>{
  const v=vista("no-valido");
  if(modo==="salida") v.salir();
  else vi.advanceTimersByTime(1500);
  expect(v.enviar).toHaveBeenCalledTimes(1);
  expect(v.enviar.mock.results[0].value.user_data.fbp).toBeUndefined();
  v.salir();
  vi.advanceTimersByTime(2000);
  expect(v.enviar).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it.each(["revocar","bloquear"] as const)("cancela las vistas pendientes al %s el permiso",modo=>{
  const v=vista();
  v[modo]();
  v.salir();
  vi.advanceTimersByTime(3000);
  expect(v.enviar).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});
