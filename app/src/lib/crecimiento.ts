export type Variante={origen:string;medio:string;campana:string;anuncio:string};
export type Gasto=Variante & {dia:string;pesos:number};
export type Campana=Variante & {
  anterior:boolean; visitas:number;cotizaciones:number;altas:number;activados:number;
  tiendas:number;conectados:number;pagos:number;ingreso:number;registrados:number;
  productos:number;presupuestos:number;pedidos:number;pro:number;
};
export type TallerMedido={
  id:string;nombre:string;plan:string;alta:string;edad:number;
  uso:Record<string,number[]>;primeras:Record<string,string>;pago:string|null;limite:boolean;reutiliza:boolean;
};
export type Medicion={hoy:string;dias:number;historial:number;minutosPublicos:number|null;campanas:Campana[];talleres:TallerMedido[];gastos:Gasto[]};
export const valor=["producto","presupuesto","pedido","publicacion","conexion"];
export const segmentos={
  semana:["Activos de valor","Hicieron una acción de valor en los últimos 7 días."],
  nuevos:["Nuevos","Confirmaron su cuenta en los últimos 7 días."],
  pendientes:["Sin activar","Sin producto, presupuesto, pedido, publicación ni vínculo con Connect registrado."],
  activados:["Activados","Al menos un hito de valor desde que medimos."],
  recurrentes:["Recurrentes","Acciones de valor en 3 o más días de los últimos 14."],
  intensivos:["Intensivos","Al menos 6 días de valor y 3 funciones distintas en 14 días."],
  riesgo:["En riesgo","Antes tuvieron 3 días de valor o más y llevan entre 7 y 29 días sin obtener otro resultado."],
  inactivos:["Inactivos","Al menos 30 días de antigüedad y sin actividad en los últimos 30."],
  potenciales:["Potenciales Pro","Sin acceso pago vigente y cerca de un límite Maker (80 %) o con uso intensivo."],
} as const;
export type Segmento=keyof typeof segmentos;
const diasUnicos=(uso:TallerMedido["uso"],tipos:string[])=>new Set(tipos.flatMap(k=>uso[k]??[]));
export function perfilar(t:TallerMedido,historial=Infinity){
  const dias=diasUnicos(t.uso,valor);
  const recientes=[...dias].filter(n=>n<14).length;
  const funciones=valor.filter(k=>t.uso[k]?.some(n=>n<14)).length;
  const intensivos=recientes>=6&&funciones>=3;
  const ultimo=Math.min(...dias);
  const activados=valor.some(k=>!!t.primeras[k]);
  const grupos:Record<Segmento,boolean>={
    semana:ultimo<7,nuevos:t.edad<7,pendientes:!activados&&t.edad<=historial,activados,
    recurrentes:recientes>=3,intensivos,
    riesgo:ultimo>=7&&ultimo<30&&[...dias].filter(d=>d<ultimo+14).length>=3,
    inactivos:historial>=30&&t.edad>=30&&Math.min(...diasUnicos(t.uso,Object.keys(t.uso)))>=30,
    potenciales:t.plan!=="Pago"&&(t.limite||intensivos),
  };
  return {...t,grupos};
}
export type Perfil=ReturnType<typeof perfilar>;

export function retencion(lista:TallerMedido[],desde:number,hasta=desde){
  // Sólo se comparan ventanas cerradas. Hoy aún puede cambiar.
  const aptos=lista.filter(t=>t.edad>hasta);
  const vuelven=aptos.filter(t=>[...diasUnicos(t.uso,Object.keys(t.uso))].some(d=>{
    const dia=t.edad-d;
    return dia>=desde&&dia<=hasta;
  }));
  return {base:aptos.length,vuelven:vuelven.length};
}
export function cohortes(lista:TallerMedido[],hoy:string){
  const semanas=new Map<string,TallerMedido[]>();
  for(const t of lista){
    const lunes=new Date(hoy+"T12:00:00Z");
    lunes.setUTCDate(lunes.getUTCDate()-t.edad);
    lunes.setUTCDate(lunes.getUTCDate()-(lunes.getUTCDay()+6)%7);
    const clave=lunes.toISOString().slice(0,10);
    if(!semanas.has(clave))semanas.set(clave,[]);
    semanas.get(clave)!.push(t);
  }
  return [...semanas].sort(([a],[b])=>b.localeCompare(a)).map(([fecha,grupo])=>({
    fecha,total:grupo.length,semanas:[1,2,3,4,5,6].map(i=>retencion(grupo,7*i,7*i+6)),
  }));
}

export function minutosHasta(lista:TallerMedido[],tipo:string){
  const tiempos=lista.filter(t=>t.primeras[tipo]).map(t=>(Date.parse(t.primeras[tipo])-Date.parse(t.alta))/60000)
    .filter(n=>n>=0).sort((a,b)=>a-b);
  const i=Math.floor(tiempos.length/2);
  return tiempos.length?Math.round((tiempos[i]+tiempos[tiempos.length-1-i])/2):null;
}

export const claveVariante=(c:Variante)=>JSON.stringify([c.origen,c.medio,c.campana,c.anuncio]);
export const costo=(pesos:number,n:number)=>pesos>0&&n>0?pesos/n:null;
export function enlace(base:string,v:Variante){
  const u=new URL(base);
  u.searchParams.set("utm_source",v.origen);
  u.searchParams.set("utm_medium",v.medio);
  u.searchParams.set("utm_campaign",v.campana);
  u.searchParams.set("utm_content",v.anuncio);
  return u.href;
}

const cero={visitas:0,cotizaciones:0,altas:0,activados:0,tiendas:0,conectados:0,pagos:0,ingreso:0,
  registrados:0,productos:0,presupuestos:0,pedidos:0,pro:0};
export function rendimiento(datos:Medicion){
  const filas=new Map(datos.campanas.filter(c=>!c.anterior).map(c=>[claveVariante(c),{...c,inversion:0}]));
  for(const g of datos.gastos){
    const k=claveVariante(g);
    const fila=filas.get(k)??{...g,...cero,anterior:false,inversion:0};
    fila.inversion+=g.pesos;
    if(fila.visitas||fila.inversion) filas.set(k,fila);
  }
  return [...filas.values()].sort((a,b)=>b.activados-a.activados||b.visitas-a.visitas);
}
export function totales(datos:Medicion,anterior=false){
  const total={...cero};
  for(const fila of datos.campanas.filter(c=>c.anterior===anterior)){
    for(const k of Object.keys(total) as (keyof typeof cero)[])total[k]+=fila[k];
  }
  return total;
}

// Umbral operativo para priorizar una revisión. No demuestra causalidad.
export function caida(actual:{visitas:number;cotizaciones:number},previo:typeof actual){
  if([actual,previo].some(c=>c.visitas<100||c.cotizaciones<10||c.visitas-c.cotizaciones<10))return null;
  const a=actual.cotizaciones/actual.visitas,b=previo.cotizaciones/previo.visitas;
  const p=(actual.cotizaciones+previo.cotizaciones)/(actual.visitas+previo.visitas);
  const error=Math.sqrt(p*(1-p)*(1/actual.visitas+1/previo.visitas));
  return b-a>1.96*error&&a<=b*.85?Math.round((1-a/b)*100):null;
}
export const oportunidades={
  pendientes:"Se registraron hace tres días o más y todavía no completaron una acción de valor.",
  riesgo:"Tuvieron uso frecuente y llevan 14 días o más sin otra acción de valor.",
  potenciales:"Se acercan al límite de Maker o muestran un uso intensivo.",
} as const;
export function alertas(lista:Perfil[]){
  return (Object.keys(oportunidades) as (keyof typeof oportunidades)[]).map(k=>({
    k,texto:oportunidades[k],talleres:lista.filter(t=>t.grupos[k]&&
      (k!=="pendientes"||t.edad>=3)&&(k!=="riesgo"||!valor.some(a=>t.uso[a]?.some(d=>d<14)))),
  })).filter(a=>a.talleres.length>=3);
}
