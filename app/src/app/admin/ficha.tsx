import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatARS } from "@/lib/format";
import { acciones, eventos, fecha, type Accion, type Detalle } from "./datos";
import { cambiar, detalle } from "./acciones";
import { Valores } from "./indicadores";
import { Auditoria, campo } from "./auditoria";

export type Destino={usuario:string}|{taller:string};
type Props={destino:Destino; dias:number; abrir:(d:Destino|null)=>void; alCambiar:()=>void};
const titulo="mt-6 mb-2 text-lg font-semibold tracking-tight";

export function Ficha({destino,dias,abrir,alCambiar}:Props){
  const dialogo=useRef<HTMLDialogElement>(null);
  const [info,mostrar]=useState<{destino:Destino;datos:Detalle|null}>();
  const [mensaje,avisar]=useState("");
  const [guardando,esperar]=useState(false);
  const [accion,elegir]=useState<{tipo:Accion;clave:string}>();
  const [version,recargar]=useState(0);
  useEffect(()=>{
    const nodo=dialogo.current!;
    nodo.showModal();
    return ()=>nodo.close();
  },[]);
  useEffect(()=>{
    let vigente=true;
    detalle(destino,dias).then(datos=>{
      if(vigente) mostrar({destino,datos});
    }).catch(()=>{if(vigente) mostrar({destino,datos:null});});
    dialogo.current?.scrollTo(0,0);
    return ()=>{vigente=false;};
  },[destino,dias,version]);
  const d=info?.destino===destino?info.datos:undefined;
  const u=d?.usuario,t=d?.taller,r=d?.uso;
  const opciones:Accion[]=[];
  if(u&&!u.operador) opciones.push(u.suspendida?"reactivar":"suspender");
  if(t&&!t.permanente){
    opciones.push("cortesia");
    if(t.cortesia) opciones.push("retirar");
    if(!t.beta&&!t.cortesia&&t.plan!=="Pago") opciones.push("extender");
  }
  async function confirmar(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(!accion||guardando)return;
    const form=new FormData(e.currentTarget);
    esperar(true);
    const ok=await cambiar(destino,accion.tipo,accion.clave,String(form.get("motivo")),Number(form.get("dias")??1)).catch(()=>false);
    esperar(false);
    if(!ok) return avisar("No pudimos confirmar el cambio. Revisá los datos y el estado de la cuenta.");
    elegir(undefined);
    avisar("Cambio guardado en la auditoría.");
    recargar(v=>v+1);
    alCambiar();
  }
  return <dialog ref={dialogo} aria-label="Ficha de administración"
    onCancel={e=>{e.preventDefault();if(!guardando) abrir(null);}}
    className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,580px)] overscroll-contain rounded-3xl border border-glass-border bg-surface px-5 pb-7 text-ink shadow-surface backdrop:bg-black/65 sm:px-8">
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface py-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-brand-text">{"usuario" in destino?"Usuario":"Taller"} · {dias} días</p>
        <h2 className="truncate text-2xl font-semibold tracking-tight">{u?.nombre??t?.nombre??"Ficha"}</h2>
      </div>
      <button aria-label="Cerrar ficha" className="rounded-full bg-surface-sunken p-3" disabled={guardando} onClick={()=>abrir(null)}><X size={18}/></button>
    </div>
    {mensaje&&<p role="status" className="my-3 text-sm text-brand-text">{mensaje}</p>}
    {d===undefined?<p>Cargando…</p>:!d||(!u&&!t)?<p>No pudimos abrir esta ficha.</p>:<>
      {u&&<>
        <p className="mt-3 text-sm wrap-anywhere">{u.email}</p>
        <Valores items={[["Acceso",u.operador?"Administrador":u.suspendida?"Suspendido":"Habilitado"],["Registro",fecha(u.alta,true)],
          ["Último ingreso",fecha(u.ingreso,true)],["Origen",d.origen??"Sin atribución"]]}/>
      </>}
      {t&&<>
        <Valores items={[["Alta",fecha(t.alta)],["Plan",t.plan],["Renovación",t.estado??"Sin contrato"],
          ["Precio contratado",t.precio?formatARS(t.precio):"—"],["Pago hasta",fecha(t.hasta)],["Fin de prueba",t.beta?"Beta abierta":fecha(t.fin)],
          ["Cortesía",t.permanente?"Permanente":fecha(t.cortesia)],["Fundador",t.fundador?"Sí":"No"],["Crédito de referidos",t.credito]]}/>
        {t.publicada&&<a className="block py-2 text-sm break-all text-brand-text" href={"/t/"+t.slug} target="_blank" rel="noreferrer">Abrir tienda · /t/{t.slug} ↗</a>}
      </>}
      <Valores items={[["Última actividad",fecha((u??t)!.ultima,true)],["Días con actividad",d.dias+" de "+dias]]}/>
      {opciones.length>0&&<div className="mt-3 rounded-2xl bg-surface-sunken p-4">
        {!accion?<div className="flex flex-wrap gap-2">{opciones.map(a=>
          <Button key={a} size="sm" onClick={()=>{avisar("");elegir({tipo:a,clave:crypto.randomUUID()});}}>{acciones[a]}</Button>)}</div>:
          <form onSubmit={confirmar} className="grid gap-3 text-sm">
            <strong>{acciones[accion.tipo]} · {u?.email??t?.nombre}</strong>
            <p className="text-ink-muted">{u?"Cambia el acceso al taller en todas las sesiones. Conserva datos, tienda y facturación.":
              t?.beta?"La beta sigue abierta. La cortesía tiene vencimiento propio y no genera cobros.":"No modifica cobros ni renovaciones automáticas."}</p>
            {["cortesia","extender"].includes(accion.tipo)&&<label>Días adicionales
              <input className={campo+" mt-1 w-full"} type="number" min={1} max={365} required name="dias" defaultValue={30}/></label>}
            <label>Motivo para la auditoría
              <textarea className={campo+" mt-1 w-full"} name="motivo" minLength={5} maxLength={240} required placeholder="Sin datos privados ni claves"/>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button disabled={guardando} size="sm" type="button" onClick={()=>{elegir(undefined);avisar("");}}>Cancelar</Button>
              <Button disabled={guardando} size="sm" variant="primary">{guardando?"Guardando…":"Confirmar cambio"}</Button>
            </div>
          </form>}
      </div>}
      <h3 className={titulo}>{u?"Talleres":"Integrantes"}</h3>
      {[...d.miembros,...d.talleres].map(m=><button key={m.id} disabled={guardando} className="block py-2 text-left text-sm wrap-anywhere text-brand-text"
        onClick={()=>{elegir(undefined);avisar("");abrir(u?{taller:m.id}:{usuario:m.id});}}>
        {m.nombre} · {m.nota==="duenio"?"Titular":m.nota} →
      </button>)}
      {r&&<>
        <h3 className={titulo}>Recursos y tienda</h3>
        <Valores items={[["Productos activos",r.productos],["Publicados",r.publicados],["Impresoras",r.impresoras],["Connect",r.conexiones],
          ["Fotos almacenadas",(r.bytes/1048576).toLocaleString("es-AR",{maximumFractionDigits:2})+" MB"],
          ["Presupuestos este mes",r.presupuestos],["Pedidos este mes",r.pedidos],["Archivos 3MF este mes",r.archivos],
          ["Visitas a la tienda",r.visitas],["Consultas",r.consultas],["Clics en WhatsApp",r.whatsapp],["Talleres referidos",r.referidos]]}/>
      </>}
      {d.renovaciones.length>0&&<><h3 className={titulo}>Historial del contrato</h3>
        {d.renovaciones.map((a,i)=><p className="text-sm" key={i}>{fecha(a.fecha,true)} · {a.estado}</p>)}</>}
      <h3 className={titulo}>Actividad reciente</h3>
      {!d.actividad.length&&<p className="text-sm text-ink-muted">Sin eventos registrados.</p>}
      {d.actividad.map((a,i)=><div className="flex flex-wrap justify-between gap-2 py-1.5 text-sm" key={i}><span>{eventos[a.tipo]}</span><span className="text-ink-muted">{fecha(a.fecha,true)}</span></div>)}
      <h3 className={titulo}>Cambios de administración</h3>
      {!d.historial.length&&<p className="text-sm text-ink-muted">Sin cambios.</p>}
      {d.historial.map(a=><Auditoria key={a.id} dato={a}/>)}
    </>}
  </dialog>;
}
