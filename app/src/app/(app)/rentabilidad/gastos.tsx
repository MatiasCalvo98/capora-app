import { Campo, Campos, Selector } from "@/components/ui/campo";
import { FormAccion, BotonAccion } from "@/components/ui/form-accion";
import { Panel } from "@/components/ui/panel";
import { formatFecha, formatImporte } from "@/lib/format";
import { categorias, ocurrencias, type Gasto, type Periodo } from "@/lib/rentabilidad";
import { cerrarGasto, nuevoGasto } from "./acciones";

export function Gastos({gastos,rango,hoy}:{gastos:Gasto[];rango:Periodo;hoy:string}){
  return <Panel id="gastos" titulo="Gastos del taller" descripcion="Anotá lo que no esté incluido en los pedidos. Evitá volver a cargar la luz, el desgaste o la publicidad de cada venta.">
    <details className="mb-4 rounded-lg bg-surface-sunken p-4">
      <summary className="cursor-pointer text-sm font-semibold text-brand-text">Agregar gasto</summary>
      <FormAccion accion={nuevoGasto} textoBoton="Registrar gasto" limpiar className="mt-4">
        <input name="id" type="hidden" value={crypto.randomUUID()} />
        <Campos>
          <Selector name="categoria" etiqueta="Categoría">{categorias.map(c=><option key={c}>{c}</option>)}</Selector>
          <Campo name="detalle" etiqueta="Concepto" maxLength={120} placeholder="Local del taller" />
          <Campo name="monto" etiqueta="Importe" numerico prefijo="$" />
          <Campo name="fecha" etiqueta="Primera fecha" type="date" defaultValue={hoy} />
        </Campos>
        <label className="text-sm"><input name="mensual" type="checkbox" /> Repetir todos los meses el mismo día o el último si el mes es más corto.</label>
      </FormAccion>
    </details>
    <p className="text-[13px] text-ink-muted">Todos los gastos · el total del tablero incluye solo los vencimientos del período.</p>
    {gastos.map(g=>{
      const veces=ocurrencias(g,rango).length;
      return <details key={g.id} className="mt-2 border-t border-line pt-3 text-sm">
        <summary className="cursor-pointer break-words">
          <b>{g.detalle}</b> · {formatImporte(g.monto)}{g.mensual?" por mes":""}
          <span className="mt-1 block text-xs text-ink-muted">{g.categoria} · {formatFecha(g.fecha)}{g.hasta?" al "+formatFecha(g.hasta):""} · {veces?formatImporte(veces*g.monto)+" en el período":"Fuera del período"}</span>
        </summary>
        {g.mensual && <FormAccion className="my-3" accion={cerrarGasto.bind(null,g.id,false)} variante="secondary" textoBoton="Guardar fin">
          <Campo name="hasta" id={"fin-"+g.id} etiqueta="Incluir vencimientos hasta" type="date" min={g.fecha} defaultValue={g.hasta??(g.fecha>hoy?g.fecha:hoy)} />
        </FormAccion>}
        <BotonAccion accion={cerrarGasto.bind(null,g.id,true)} confirmar="Se quitará este gasto de todos los períodos. Para corregirlo, volvé a cargarlo. ¿Anular?">Anular gasto</BotonAccion>
      </details>;
    })}
  </Panel>;
}
