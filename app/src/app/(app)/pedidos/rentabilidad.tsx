import { Campo, Campos, Selector } from "@/components/ui/campo";
import { FormAccion } from "@/components/ui/form-accion";
import { Panel } from "@/components/ui/panel";
import { leerImpresoras, leerTaller } from "@/lib/datos/leer";
import { leerPlacas } from "@/lib/datos/produccion";
import { resultadoPedido } from "@/lib/datos/rentabilidad";
import { formatImporte, formatPct } from "@/lib/format";
import { numParaCampo } from "@/lib/numeros";
import type { Pedido } from "@/lib/pedidos";
import { claves, rubros } from "@/lib/rentabilidad";
import { guardarResultado } from "../rentabilidad/acciones";

const dinero=(n:number|null)=>n==null?"—":formatImporte(n);

export async function RentabilidadPedido({p}:{p:Pedido}){
  const [r,maquinas,taller,placas]=await Promise.all([resultadoPedido(p),leerImpresoras(),leerTaller(),leerPlacas(p.id)]);
  const v=r.registro;
  const buenas=placas.filter(x=>x.estado==="Finalizada");
  const unica=new Set(buenas.map(x=>x.impresora_id)).size===1;
  const minutos=unica?Math.round(buenas.reduce((a,x)=>a+x.segundos,0)/60):undefined;
  const cancelado=p.estado==="cancelado";
  const detalle:[string,number|null,number|null][]=[
    ["Venta",p.total,r.venta],["Producción",r.previsto,r.produccion],
    ...claves.filter(k=>r.previstos[k] || r.cargos[k]).map((k):[string,number,number]=>[rubros[k],r.previstos[k],r.cargos[k]]),
    ["Pérdida por fallas",null,r.incompletas?null:r.perdidas],["Ganancia",r.estimada,r.ganancia],
  ];
  const rotulo=r.confirmado?"Confirmado":r.ganancia==null?"Incompleto":"Estimado";
  return <Panel id="rentabilidad" titulo="Rentabilidad" descripcion={cancelado?"Cancelado · sin venta. Revisá los costos que absorbió el taller.":"Resultado del trabajo antes de gastos generales."}>
    <div className="grid grid-cols-2 gap-3 rounded-lg bg-surface-sunken p-4">
      {[["Ganancia prevista",dinero(r.estimada)],[rotulo,dinero(r.ganancia)],
        ["Margen",r.margen==null?"—":formatPct(r.margen)],["Por hora de máquina",dinero(r.hora)]].map(([k,n])=>
        <div key={k}><p className="text-xs text-ink-muted">{k}</p><b className="tabular break-words">{n}</b></div>)}
    </div>
    {r.diferencia!=null && <p className="mt-4 text-sm">Diferencia con el presupuesto <b className={r.diferencia<0?"text-norinde-fg":"text-rinde-fg"}>{dinero(r.diferencia)}</b></p>}
    <div className="mt-3 text-[13px]">
      <div className="grid grid-cols-3 text-right text-xs text-ink-muted"><span/><span>Previsto</span><span>{rotulo}</span></div>
      {detalle.map(([k,a,b])=><div key={k} className="grid grid-cols-3 gap-1 border-b border-line py-2 break-words">
        <span>{k}</span><span className="tabular text-right text-ink-muted">{dinero(a)}</span><b className="tabular text-right">{dinero(b)}</b>
      </div>)}
    </div>
    {p.reserva!=null && <p className="mt-3 text-xs text-ink-muted">La producción prevista incluye {dinero(p.reserva)} de reserva. Al confirmar se toman las fallas registradas.</p>}
    {r.incompletas && <p className="my-3 text-sm text-justo-fg">Hay fallas sin costo histórico. El resultado queda incompleto.</p>}
    {v ? <p className="mt-3 text-sm text-ink-muted">Materiales {dinero(v.materiales)} · Luz {dinero(r.energia)} · Desgaste {dinero(r.desgaste)} · Trabajo {dinero(r.trabajo)}. Se cuentan {r.minutos} min de máquina incluyendo fallas.</p>
      : <p className="mt-3 text-sm text-ink-muted">Falta confirmar los costos reales. Si no conocemos la reserva o el costo, la ganancia puede quedar pendiente.</p>}
    <details className="mt-4">
      <summary className="cursor-pointer font-semibold text-brand-text">{v?"Editar costos reales":"Registrar costos reales"}</summary>
      <FormAccion className="mt-4" accion={guardarResultado.bind(null,p.id,!!v)} textoBoton="Guardar costos">
        <p className="text-[13px] text-ink-muted">Incluí materiales, embalaje y extras de la impresión correcta. {r.consumo!=null?"Consumo registrado en stock · "+dinero(r.consumo)+". Sumá lo que falte.":"Ingresá el total que usaste."} Las fallas se suman aparte.</p>
        <Campos>
          <Campo etiqueta="Total de materiales" name="materiales" id="real-materiales" numerico prefijo="$" defaultValue={numParaCampo(v?.materiales??r.consumo)} />
          <Selector etiqueta="Impresora usada" name="impresora" id="real-impresora" defaultValue={v?v.impresora??"":unica?buenas[0].impresora_id:""}>
            <option value="">Sin impresión</option>
            {v?.impresora && !maquinas.some(i=>i.id===v.impresora) && <option value={v.impresora}>Máquina anterior</option>}
            {maquinas.map(i=><option key={i.id} value={i.id}>{i.nombre} · {dinero(v?.impresora===i.id?v.energiaHora+v.desgasteHora:i.amortizacionHora+i.consumoWatts*taller.precioKwh/1000)}/h</option>)}
          </Selector>
          <Campo etiqueta="Impresión exitosa" name="minutos" id="real-minutos" numerico sufijo="min" defaultValue={v?.minutos??minutos} ayuda={!v&&buenas.length?(unica?"Sugerido por Connect. Revisá el tiempo registrado.":"Varias máquinas. Revisá los tiempos y tarifas de cada tanda."):undefined} />
          <Campo etiqueta="Trabajo manual" name="manual" numerico sufijo="min" defaultValue={v?.manual} ayuda={dinero(v?.trabajoHora??taller.horaTrabajo)+"/h"} />
        </Campos>
        <p className="text-[13px] text-ink-muted">Cargos totales del pedido en pesos. Dejá en blanco para usar el importe indicado. Escribí 0 si no te lo cobraron.</p>
        <Campos>{claves.map(k=><Campo key={k} name={k} etiqueta={rubros[k]} numerico prefijo="$"
          placeholder={numParaCampo(cancelado?0:r.previstos[k])} defaultValue={numParaCampo(v?.cargos[k])} />)}</Campos>
      </FormAccion>
    </details>
  </Panel>;
}
