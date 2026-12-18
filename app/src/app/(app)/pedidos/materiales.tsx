import Link from "next/link";
import { AlertTriangle, CheckCircle2, Layers3 } from "lucide-react";
import { ColorInsumo } from "@/components/app/color-insumo";
import { Panel } from "@/components/ui/panel";
import { Campo, Campos, Selector } from "@/components/ui/campo";
import { FormAccion } from "@/components/ui/form-accion";
import { historiaPedido, leerInventario, type Inventario, type SaldoStock } from "@/lib/datos/inventario";
import { leerPlan } from "@/lib/datos/suscripcion";
import { leerImpresoras } from "@/lib/datos/leer";
import { formatImporte, formatDuracion } from "@/lib/format";
import { agrupar, cantidadTexto, type MaterialStock } from "@/lib/inventario";
import { numParaCampo } from "@/lib/numeros";
import type { Pedido } from "@/lib/pedidos";
import { registrar } from "../insumos/inventario-acciones";

const fecha=new Intl.DateTimeFormat("es-AR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"America/Argentina/Buenos_Aires"});

function Linea({s, cantidad, falta}:{s:SaldoStock; cantidad:number; falta:number}){
  return <Link href={`/insumos/${s.i.id}`} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3 text-sm first:border-0">
    <span className="flex min-w-0 items-center gap-2"><ColorInsumo insumo={s.i} /><span className="break-words">{s.i.nombre}</span></span>
    <span className="tabular font-semibold">{cantidadTexto(cantidad,s.i.unidad)}</span>
    {falta>0 && <span className="w-full text-xs font-medium text-justo-fg">Faltan {cantidadTexto(falta,s.i.unidad)} · Registrar compra →</span>}
  </Link>;
}

export async function Disponibilidad({lineas}:{lineas:MaterialStock[]}) {
  const inv=await leerInventario();
  const lista=agrupar(lineas);
  if(!inv.materiales.length) return null;
  if(!lista.length) return <Panel titulo="Sin materiales asociados"
    descripcion="Este presupuesto no genera reservas. Podés registrar el consumo manualmente desde el pedido." />;
  return <Panel titulo="Materiales para este presupuesto" descripcion={(await leerPlan()).pro?"Se reservan cuando confirmás el pedido. Podés aceptarlo aunque falte material.":"En Maker podés registrar el consumo manualmente al terminar."}>
    {lista.map(m=>{
      const s=inv.stock.get(m.insumo);
      if(!s) return <Link className="block py-2 text-sm text-ink-muted" key={m.insumo} href={`/insumos/${m.insumo}`}>
        {inv.porId.get(m.insumo)?.nombre ?? "Insumo"} · Sin control de stock</Link>;
      return <Linea key={m.insumo} s={s} cantidad={m.cantidad} falta={m.cantidad-Math.max(0,s.disponible)}/>;
    })}
  </Panel>;
}

function Cantidades({inv,reservado,modo}:{inv:Inventario;reservado:Map<string,number>;modo:"falla"|"consumo"}){
  const esFalla=modo==="falla";
  function campo(s:SaldoStock) {
    const i=s.i;
    return <Campo key={i.id} id={modo+i.id} etiqueta={i.nombre} name={"uso-"+i.id} numerico sufijo={i.unidad} placeholder="0"
      defaultValue={esFalla ? "" : numParaCampo(reservado.get(i.id))}
      ayuda={`Stock físico · ${cantidadTexto(s.fisico,i.unidad)}`} />;
  }
  const extras=inv.materiales.filter(m=>!reservado.has(m.i.id));
  return <>
    {reservado.size>0 && <Campos>{inv.materiales.filter(m=>reservado.has(m.i.id)).map(campo)}</Campos>}
    {extras.length>0 && <details open={!reservado.size}>
      <summary className="cursor-pointer text-sm font-medium text-brand-text">{reservado.size?"Agregar otro material":"Elegir materiales"}</summary>
      <div className="mt-3 max-h-72 overflow-auto"><Campos>{extras.map(campo)}</Campos></div>
    </details>}
  </>;
}

export async function MaterialesPedido({p,inv}:{p:Pedido;inv:Inventario}){
  const [{movs,fallas},maquinas]=await Promise.all([historiaPedido(p.id),leerImpresoras()]);
  const produciendo=p.estado==="por_imprimir" || p.estado==="imprimiendo";
  const reservado=new Map<string,number>();
  for(const s of inv.materiales) {
    const r=s.pendientes.find(r=>r.pedido_id===p.id);
    if(r) reservado.set(s.i.id,Number(r.cantidad));
  }
  const consumos=movs.filter(m=>m.tipo==="consumo");
  if(!produciendo && !fallas.length && !p.consumido) return null;
  const detalle=(mov:typeof movs[number])=>{
    const i=inv.porId.get(mov.insumo_id);
    return <p key={mov.id} className="tabular mt-1 text-sm break-words text-ink-muted">
      {i?.nombre} · {cantidadTexto(-mov.cantidad,i?.unidad??"")}
    </p>;
  };
  return <Panel titulo="Materiales y fallas" descripcion={produciendo ? "La merma se registra aparte del consumo de las piezas terminadas." : undefined}>
    {produciendo && <>
      {reservado.size>0 ? <>
        <div className="flex items-center gap-2 text-sm font-semibold"><Layers3 className="size-4 text-brand-text" />Reservado para este pedido</div>
        {[...reservado].map(([id,cantidad])=>{
          const s=inv.stock.get(id)!;
          return <Linea key={id} s={s} cantidad={cantidad} falta={s.faltantes[p.id]??0}/>;
        })}
      </> : <p className="text-sm text-ink-muted">Sin reservas. {inv.materiales.length?"Podés cargar el consumo manualmente.":<Link className="font-semibold text-brand-text" href="/insumos">Activar inventario en Insumos →</Link>}</p>}
      <details className="mt-3 rounded-lg bg-surface-sunken px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold"><AlertTriangle className="mr-2 inline size-4 text-justo-fg" />Registrar falla</summary>
        <FormAccion accion={registrar.bind(null,"falla",p.id,crypto.randomUUID())} textoBoton="Guardar falla" className="mt-4" limpiar>
          <Campo etiqueta="Motivo" name="motivo" maxLength={300} list="motivos-falla" placeholder="Elegí o escribí un motivo" />
          <datalist id="motivos-falla">
            {["Falta de adherencia","Obstrucción","Falla de soportes","Corte de energía","Error de configuración"].map(m=><option key={m} value={m}/>)}
          </datalist>
          <Campos>
            <Selector etiqueta="Impresora" name="impresora" defaultValue={maquinas.length===1?maquinas[0].id:""}>
              <option value="">Sin asignar</option>
              {maquinas.map(i=><option key={i.id} value={i.id}>{i.nombre}</option>)}
            </Selector>
            <Campo etiqueta="Tiempo perdido" numerico name="minutos" sufijo="min" placeholder="0" />
          </Campos>
          {inv.materiales.length>0 && <p className="text-[13px] text-ink-muted">Indicá solo el material perdido. Se descuenta ahora y se mantiene la reserva hasta terminar o cancelar.</p>}
          <Cantidades inv={inv} reservado={reservado} modo="falla" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" defaultChecked name="reimprimir" value="si"/> Hay que reimprimir</label>
          <p className="text-xs text-ink-muted">La pérdida estimada incluye los insumos registrados, la energía y la amortización de la impresora.</p>
        </FormAccion>
      </details>
      {inv.materiales.length>0 && <details className="mt-3 rounded-lg bg-rinde-bg px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-brand-text"><CheckCircle2 className="mr-2 inline size-4"/>Finalizar impresión</summary>
        <FormAccion accion={registrar.bind(null,"consumo",p.id,crypto.randomUUID())} textoBoton="Confirmar y pasar a entrega" className="mt-4">
          <p className="text-[13px]">Revisá el consumo real, sin las fallas ya registradas. Indicá 0 si no usaste un insumo reservado. Al confirmar se descuenta el consumo y se liberan las reservas.</p>
          <Cantidades inv={inv} reservado={reservado} modo="consumo" />
        </FormAccion>
      </details>}
    </>}
    {p.consumido && <div className="text-sm"><b>Consumo confirmado</b>
      {consumos.length?consumos.map(detalle):<p>Sin material consumido.</p>}</div>}
    {fallas.map(f=><div key={f.id} className="mt-4 border-t border-line pt-4 text-sm">
      <div className="flex flex-wrap justify-between gap-2 font-semibold">
        <span className="min-w-0 break-words">Falla · {f.motivo}</span>
        <span className="tabular text-justo-fg">{f.costo_centavos==null?"Costo incompleto":formatImporte(f.costo_centavos/100)}</span>
      </div>
      <p className="mt-1 text-xs text-ink-muted">{fecha.format(new Date(f.ocurrio_at))} · {formatDuracion(f.minutos_perdidos)}
        {f.impresora_id && " · "+(maquinas.find(m=>m.id===f.impresora_id)?.nombre??"Impresora archivada")}
        {f.reimprimir?" · Con reimpresión":" · Sin reimpresión"}</p>
      {movs.filter(m=>m.falla_id===f.id).map(detalle)}
    </div>)}
  </Panel>;
}
