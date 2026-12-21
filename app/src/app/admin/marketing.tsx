import { useState } from "react";
import { Check, Copy, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatARS } from "@/lib/format";
import { claveVariante, costo, enlace, rendimiento, type Gasto, type Medicion, type Variante } from "@/lib/crecimiento";
import { invertir } from "./acciones";
import { campo } from "./auditoria";
import { porcentaje } from "./datos";

const caja="glass min-w-0 rounded-3xl p-5 sm:p-7";
const nota="text-[13px] leading-5 text-ink-muted";
const nombre={origen:"Plataforma",medio:"Medio",campana:"Campaña",anuncio:"Anuncio"};
const inicial={origen:"instagram",medio:"social",campana:"lanzamiento",anuncio:"margen"};
const llaves=Object.keys(nombre) as (keyof Variante)[];
const valido=(v:Variante)=>llaves.every(k=>/^[a-z0-9_-]{1,48}$/.test(v[k])&&!/[0-9]{8}/.test(v[k]));
const precio=(g:number,n:number)=>{const v=costo(g,n);return v===null?"—":formatARS(v);};

export function Marketing({d,preview,recargar}:{d:Medicion;preview:boolean;recargar:()=>void}){
  const [v,editar]=useState<Variante>(inicial);
  const [ruta,elegir]=useState("/descubri");
  const [texto,buscar]=useState("");
  const [copiado,copiar]=useState(false);
  const [gasto,abrir]=useState<(Gasto&{clave:string})|null>(null);
  const [mensaje,avisar]=useState("");
  const [guardando,esperar]=useState(false);
  const [limite,ampliar]=useState(8);
  const filas=rendimiento(d).filter(f=>llaves.some(k=>f[k].includes(texto.trim().toLowerCase())));
  const base=typeof window==="undefined"?"":window.location.origin;
  const link=base&&valido(v)?enlace(base+ruta,v):"";
  function total(x:Variante,dia:string){
    return d.gastos.find(g=>g.dia===dia&&claveVariante(g)===claveVariante(x))?.pesos??0;
  }
  function cargar(x:Variante,dia=d.hoy){
    const variante={origen:x.origen,medio:x.medio,campana:x.campana,anuncio:x.anuncio};
    abrir({...variante,dia,pesos:total(x,dia),clave:crypto.randomUUID()});
    avisar("");
    document.getElementById("inversion")?.scrollIntoView({block:"center"});
  }
  async function guardar(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(!gasto||guardando)return;
    const {clave,...datos}=gasto;
    esperar(true);
    const ok=await invertir(datos,clave).catch(()=>false);
    esperar(false);
    if(!ok)return avisar("No se pudo confirmar el importe. Revisá los datos y volvé a intentar.");
    avisar("Inversión guardada · "+formatARS(datos.pesos)+" · "+datos.anuncio);
    abrir(null);
    recargar();
  }
  const desde=new Date(d.hoy+"T12:00:00Z");
  desde.setUTCDate(desde.getUTCDate()-d.dias+1);
  return <>
    <section className={caja}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-xl font-semibold tracking-tight">Generar enlace de campaña</h2>
          <p className={nota}>Usá una etiqueta distinta por anuncio. Sólo letras, números, guiones y guiones bajos, sin datos personales.</p></div>
        <select className={campo} aria-label="Destino del enlace" value={ruta} onChange={e=>{elegir(e.target.value);copiar(false);}}>
          <option value="/descubri">Landing</option><option value="/cotizar">Calculadora</option>
        </select>
      </div>
      <div className="my-5 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {llaves.map(k=><label key={k} className="grid min-w-0 gap-2 text-sm">{nombre[k]}
          <input className={campo} maxLength={48} value={v[k]} onChange={e=>{editar({...v,[k]:e.target.value.toLowerCase()});copiar(false);}}/>
        </label>)}
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-sunken p-4">
        <div className="min-w-0 flex-1 basis-64"><p className="mb-1 text-xs text-ink-muted">{preview?"Enlace de prueba local":"Enlace para compartir"}</p>
          <p className="break-all font-mono text-xs text-brand-text">{link||"Revisá las cuatro etiquetas. Evitá secuencias de ocho dígitos."}</p></div>
        <Button size="sm" disabled={!link} onClick={async()=>{
          try{await navigator.clipboard.writeText(link);copiar(true);}catch{avisar("Seleccioná el enlace y copialo manualmente.");}
        }}>{copiado?<Check size={15}/>:<Copy size={15}/>}{copiado?"Copiado":"Copiar enlace"}</Button>
        <Button size="sm" variant="primary" disabled={!link||guardando} onClick={()=>cargar(v)}><Plus size={15}/>Cargar inversión</Button>
      </div>
      <div id="inversion" aria-live="polite">
        {mensaje&&<p className="mt-3 text-sm text-brand-text">{mensaje}</p>}
        {gasto&&<form className="mt-5 grid min-w-0 gap-4 border-t border-line pt-5" onSubmit={guardar}>
          <div className="flex items-center justify-between gap-2">
            <b className="text-sm wrap-anywhere">{llaves.map(k=>gasto[k]).join(" · ")}</b>
            <button type="button" disabled={guardando} aria-label="Cancelar inversión" onClick={()=>{abrir(null);avisar("");}}><X size={19}/></button>
          </div>
          <fieldset disabled={guardando} className="flex min-w-0 flex-wrap items-end gap-4">
            <label className="grid min-w-0 gap-2 text-sm">Día
              <input className={campo} type="date" min={desde.toISOString().slice(0,10)} max={d.hoy} value={gasto.dia} required
                onChange={e=>abrir({...gasto,dia:e.target.value,pesos:total(gasto,e.target.value),clave:crypto.randomUUID()})}/></label>
            <label className="grid min-w-0 gap-2 text-sm">Inversión total del día (ARS)
              <input className={campo} type="number" min={0} max={1000000000} required value={Number.isNaN(gasto.pesos)?"":gasto.pesos}
                onChange={e=>abrir({...gasto,pesos:e.target.valueAsNumber,clave:crypto.randomUUID()})}/></label>
            <Button variant="primary" disabled={guardando}>{guardando?"Guardando…":"Guardar inversión"}</Button>
          </fieldset>
          <p className={nota}>Total anterior del día · {formatARS(total(gasto,gasto.dia))}. El nuevo importe reemplaza el anterior. Para anularlo, guardá $0.</p>
        </form>}
      </div>
    </section>
    <section className={caja}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight">Rendimiento por anuncio</h2>
        <input type="search" className={campo+" max-w-full"} placeholder="Filtrar por etiqueta" aria-label="Filtrar por etiqueta" value={texto} onChange={e=>{buscar(e.target.value);ampliar(8);}}/>
      </div>
      <p className={nota+" my-3"}>Visitas e inversión en {d.dias} días. Los resultados incluyen cobros posteriores de esas altas, sin reintegros. El guion indica que faltan datos.</p>
      {!filas.length&&<p className="py-5 text-sm">Sin resultados para este período y filtro.</p>}
      {filas.slice(0,limite).map(f=><article key={claveVariante(f)} className="grid min-w-0 gap-3 border-t border-line py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 break-all">
            <h3 className="font-semibold">{f.anuncio||"Sin anuncio"} <span className="font-normal text-brand-text">· {f.origen}</span></h3>
            <p className={nota}>{[f.medio,f.campana].filter(Boolean).join(" · ")||"Sin campaña"}</p>
          </div>
          {valido(f)&&<Button size="sm" disabled={guardando} onClick={()=>cargar(f)}>Editar inversión</Button>}
        </div>
        <dl className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-5">
          {([["Visitas",f.visitas],["Cotizaciones",f.cotizaciones],["Altas",f.altas],["Activados",f.activados],["Visita a activación",porcentaje(f.activados,f.visitas)],
            ["Pagaron Pro",f.pagos],["Del alta al pago",porcentaje(f.pagos,f.altas)],["Cobrado",formatARS(f.ingreso)],
            ["De visita a pago",porcentaje(f.pagos,f.visitas)],["Por taller pago",precio(f.ingreso,f.pagos)],
            ["Inversión",f.inversion?formatARS(f.inversion):"—"],["Costo por alta",precio(f.inversion,f.altas)],["Costo por activación",precio(f.inversion,f.activados)],
            ["CAC publicitario",precio(f.inversion,f.pagos)],["ROAS",f.inversion&&f.pagos?(f.ingreso/f.inversion).toLocaleString("es-AR",{maximumFractionDigits:2})+"×":"—"]] as const)
            .map(([k,n])=><div key={k}><dt className={nota}>{k}</dt><dd className="break-all font-semibold tabular-nums">{n}</dd></div>)}
        </dl>
        {d.gastos.filter(g=>g.pesos>0&&claveVariante(g)===claveVariante(f)).length>0&&
          <details className={nota}><summary className="cursor-pointer text-brand-text">Inversión por día</summary>
            {d.gastos.filter(g=>g.pesos>0&&claveVariante(g)===claveVariante(f)).map(g=>
              <button className="block py-2" key={g.dia} disabled={guardando} onClick={()=>cargar(f,g.dia)}>{g.dia.split("-").reverse().join("/")} · {formatARS(g.pesos)} · Editar</button>)}
          </details>}
      </article>)}
      {filas.length>limite&&<Button onClick={()=>ampliar(limite+8)}>Ver más anuncios</Button>}
    </section>
  </>;
}
