import { useEffect, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listar } from "./acciones";
import { Auditoria, campo } from "./auditoria";
import { fecha, type Lista } from "./datos";
import { Ficha, type Destino } from "./ficha";
import { useVivo } from "./usar-vivo";
import { tiempo, type DirectorioVivo } from "@/lib/presencia";

const filtros={
  usuarios:[["habilitada","Habilitados"],["suspendida","Suspendidos"],["operador","Administradores"]],
  talleres:[...["Beta","Prueba","Cortesía","Pago","Maker"].map(p=>[p,p]),["tienda","Tienda publicada"],["inactivo","Sin actividad"],
    ["cancelado","Canceladas"],["pendiente","Pendientes"],["pausado","Pausadas"],["fallido","Fallidas"]],
  auditoria:[],
};
type Props={vista:keyof typeof filtros;inicial:string;dias:number;version:string;alCambiar:()=>void};

export function Directorio({vista,inicial,dias,version,alCambiar}:Props){
  const [texto,escribir]=useState("");
  const [filtro,filtrar]=useState(inicial);
  const [pagina,ir]=useState(0);
  const [destino,abrir]=useState<Destino|null>(null);
  const [lista,mostrar]=useState<{clave:string;datos:Lista|null}>();
  const clave=JSON.stringify([vista,pagina,texto,filtro,dias,version]);
  useEffect(()=>{
    let vigente=true;
    const timer=setTimeout(async()=>{
      const datos=await listar(vista,pagina,texto,filtro,dias).catch(()=>null);
      if(vigente) mostrar({clave,datos});
    },texto?280:0);
    return ()=>{vigente=false;clearTimeout(timer);};
  },[clave,vista,pagina,texto,filtro,dias]);
  const datos=lista?.clave===clave?lista.datos:undefined;
  const {datos:presencia,error:errorVivo}=useVivo<DirectorioVivo>(
    vista==="usuarios"&&datos?.filas.length?datos.filas.map(u=>u.id).join(","):null
  );
  return <section className="glass min-w-0 rounded-3xl p-4 sm:p-7">
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <label className="relative min-w-0 flex-1 basis-64"><Search size={17} className="absolute top-3 left-3 text-ink-muted"/>
        <input type="search" aria-label="Buscar" className={campo+" w-full pl-10"} value={texto} maxLength={90}
          placeholder={vista==="auditoria"?"Buscar por acción, cuenta o motivo":"Buscar por nombre, email o ID"}
          onChange={e=>{escribir(e.target.value);ir(0);}}/>
      </label>
      {vista!=="auditoria"&&<select className={campo} aria-label="Filtrar" value={filtro} onChange={e=>{filtrar(e.target.value);ir(0);}}>
        <option value="">Todos</option>{filtros[vista].map(([k,l])=><option key={k} value={k}>{l}</option>)}
      </select>}
    </div>
    <p className="mb-3 text-xs text-ink-muted" role="status">{datos===undefined?"Buscando…":!datos?"No se pudo cargar la lista.":datos.total===0?"Sin coincidencias.":datos.total===1?"1 resultado":datos.total+" resultados · Más recientes primero"}</p>
    <div className="divide-y divide-line">
      {datos?.filas.map(r=>{
        if("accion" in r) return <Auditoria dato={r} key={r.id}/>;
        const usuario="email" in r;
        const vivo=usuario?presencia?.[r.id]:null;
        const estado=usuario?(r.suspendida?"Suspendido":r.operador?"Admin":"Habilitado"):r.plan;
        return <button key={r.id} className="grid w-full grid-cols-[1fr_auto_auto] items-center gap-3 rounded-lg py-4 text-left hover:bg-surface-sunken sm:px-3 md:grid-cols-[minmax(0,2fr)_1fr_1fr_7rem_auto]"
          onClick={()=>abrir(usuario?{usuario:r.id}:{taller:r.id})}>
          <span className="grid min-w-0 gap-1"><b className="truncate text-sm font-semibold">{r.nombre}</b>
            <span className="truncate text-xs text-ink-muted">{usuario?r.email:r.publicada?"/t/"+r.slug:r.estado??"Sin tienda pública"}</span>
            {usuario&&<span className={"text-xs "+(vivo?.estado==="en linea"?"text-brand-text":vivo?.estado==="inactivo"?"text-alert":"text-ink-muted")}>
              {errorVivo?"Presencia no disponible":!presencia?"Consultando…":vivo?.estado==="en linea"?"● En línea":
                vivo?.estado==="inactivo"?"◐ Inactivo":vivo?"○ Desconectado · "+tiempo(vivo.fecha,new Date().getTime()):"○ Sin señal en 24 h"}
            </span>}</span>
          <span className="hidden text-sm md:block"><span className="block text-xs text-ink-muted">Alta</span>{fecha(r.alta)}</span>
          <span className="hidden text-sm md:block"><span className="block text-xs text-ink-muted">Última actividad</span>{fecha(r.ultima)}</span>
          <span className={"w-fit rounded-full px-3 py-1.5 text-xs font-medium "+(estado==="Suspendido"?"bg-norinde-bg text-norinde-fg":"bg-rinde-bg text-rinde-fg")}>{estado}</span>
          <ChevronRight size={17} className="text-ink-muted"/>
        </button>;
      })}
    </div>
    {datos&&datos.total>10&&<div className="mt-4 flex items-center justify-between gap-2 text-xs">
      <Button size="sm" disabled={!pagina} onClick={()=>ir(pagina-1)}>Anterior</Button>
      {pagina+1} de {Math.ceil(datos.total/10)}
      <Button size="sm" disabled={(pagina+1)*10>=datos.total} onClick={()=>ir(pagina+1)}>Siguiente</Button>
    </div>}
    {destino&&<Ficha destino={destino} dias={dias} abrir={abrir} alCambiar={alCambiar}/>}
  </section>;
}
