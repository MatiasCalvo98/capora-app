type Evento = "visita" | "cotizacion" | "continuar" | "actividad" | "calculadora";

export function etiqueta(valor:string|null){
  return valor && /^[a-zA-Z0-9_-]{1,48}$/.test(valor) && !/[0-9]{8}/.test(valor) ? valor.toLowerCase() : "";
}

// La sesión corta permite volver por enlace de acceso en otra pestaña.
export function sesion(){
  const clave="capora-origen";
  const [id,fin]=localStorage.getItem(clave)?.split("|")??[];
  if(id&&Number(fin)>Date.now())return id;
  const nuevo=crypto.randomUUID();
  localStorage.setItem(clave,nuevo+"|"+(Date.now()+86400000));
  return nuevo;
}

export function medir(evento:Evento){
  try {
    if(navigator.doNotTrack==="1"||("globalPrivacyControl" in navigator&&navigator.globalPrivacyControl)) return;
    const visitante=evento!=="actividad"&&evento!=="calculadora";
    const id=sesion();
    const dia=new Date(Date.now()-10800000).toISOString().slice(0,10);
    const clave="capora-medicion-"+evento;
    const marca=id+dia;
    if(visitante&&sessionStorage.getItem(clave)===marca)return;
    const params=new URLSearchParams(location.search);
    const headers:Record<string,string>={"X-Capora-Evento":evento,"X-Capora-Sesion":id};
    if(visitante){
      sessionStorage.setItem(clave,marca);
      headers["X-Capora-Origen"]=etiqueta(params.get("utm_source"));
      headers["X-Capora-Medio"]=etiqueta(params.get("utm_medium"));
      headers["X-Capora-Campana"]=etiqueta(params.get("utm_campaign"));
      headers["X-Capora-Anuncio"]=etiqueta(params.get("utm_content"));
    }
    void fetch("/descubri/metricas",{
      method:"POST",headers,credentials:visitante?"omit":"same-origin",referrerPolicy:"no-referrer",keepalive:true,
    }).catch(()=>{});
  } catch {
    // La medición es opcional. Sin almacenamiento o conexión, la aplicación sigue disponible.
  }
}
