"use client";

import { useRef, useState } from "react";
import { Campo, Campos } from "@/components/ui/campo";
import { Button } from "@/components/ui/button";
import { DESGASTE_INICIAL, estimarDesgaste, leerDesgaste, referencia } from "@/lib/desgaste";
import { numParaCampo } from "@/lib/numeros";
import { formatARS } from "@/lib/format";

type Props = { valor: string; cambiar: (valor: string) => void; minutos: number; bloqueado?: boolean };

export function Desgaste({ valor, cambiar, minutos, bloqueado }: Props) {
  const [datos, editar] = useState(referencia);
  const [pesos, enPesos] = useState(false);
  const [repuestos, modificar] = useState("");
  const detalle = useRef<HTMLDetailsElement>(null);
  const tarifa = leerDesgaste(valor);
  const estimacion = estimarDesgaste({ ...datos, repuestos: pesos ? repuestos : undefined });
  return <fieldset disabled={bloqueado} className="mt-5 min-w-0 rounded-2xl border border-line bg-surface-sunken/40 p-4">
    <div className="grid items-center gap-3 sm:grid-cols-[minmax(180px,1fr)_1fr]">
      <Campo etiqueta="Desgaste de la máquina" name="desgaste" numerico prefijo="$" sufijo="/h"
        value={valor} maxLength={20} onChange={e => cambiar(e.target.value)}
        aria-invalid={tarifa == null} ayuda={tarifa == null ? "Ingresá un importe desde $0 con hasta dos decimales." : undefined}/>
      <div className="text-[13px] leading-5 text-ink-muted">
        {tarifa != null && minutos > 0 && Number.isFinite(minutos) &&
          <p className="tabular font-semibold text-brand-text">{formatARS(tarifa * minutos / 60)} por esta impresión</p>}
        <p>Cubre la impresora y sus repuestos. La luz y las fallas se calculan aparte.</p>
        {tarifa === 0 && <button type="button" className="mt-1 font-semibold text-brand-text underline"
          onClick={() => cambiar(numParaCampo(DESGASTE_INICIAL))}>Usar ejemplo de {formatARS(DESGASTE_INICIAL)}/h</button>}
      </div>
    </div>
    <details ref={detalle} className="mt-3">
      <summary className="cursor-pointer text-sm font-medium text-brand-text">¿Cuánto pongo por hora?</summary>
      <p className="my-3 text-[13px] leading-5 text-ink-muted">Dividí el valor de la impresora más los repuestos por las horas que pensás usarla para recuperar la inversión. Ajustá el ejemplo a tu máquina.</p>
      <Campos>
        <Campo etiqueta="Valor de la impresora" name="valorEquipo" numerico prefijo="$" value={datos.valor}
          onChange={e => editar({ ...datos, valor: e.target.value })}/>
        <Campo etiqueta="Horas de uso previstas" name="vida" numerico sufijo="h" value={datos.horas}
          onChange={e => editar({ ...datos, horas: e.target.value })}/>
        <div>
          <Campo etiqueta="Repuestos" name="repuestos" numerico prefijo={pesos ? "$" : undefined} sufijo={pesos ? undefined : "%"}
            ayuda={pesos ? "Total para esas horas." : "Sobre el valor de la impresora."}
            value={pesos ? repuestos : datos.porcentaje}
            onChange={e => pesos ? modificar(e.target.value) : editar({ ...datos, porcentaje: e.target.value })}/>
          <button type="button" className="mt-1 text-xs font-medium text-brand-text underline" onClick={() => enPesos(!pesos)}>
            {pesos ? "Usar porcentaje" : "Cargar en pesos"}
          </button>
        </div>
      </Campos>
      {estimacion == null ? <p className="mt-3 text-sm text-justo-fg" role="status">Revisá los importes, las horas mayores a cero y el porcentaje de 0 a 100 %.</p> :
        <Button type="button" className="mt-4" size="sm" onClick={() => {
          cambiar(numParaCampo(estimacion));
          if (detalle.current) detalle.current.open = false;
        }}>Usar ${estimacion.toLocaleString("es-AR")}/h</Button>}
    </details>
  </fieldset>;
}
