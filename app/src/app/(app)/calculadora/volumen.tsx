import { useState } from "react";
import { Campo, Campos } from "@/components/ui/campo";
import { Panel } from "@/components/ui/panel";
import { simularVolumen, type cotizar } from "@/lib/cotizacion";
import type { Canal } from "@/lib/costos";
import { formatARS } from "@/lib/format";
import { leerNumero, pctParaCampo } from "@/lib/numeros";

export function Volumen({ costo, unidades, canal, precio, objetivo }: {
  costo: ReturnType<typeof cotizar>["costo"]; unidades: number; canal: Canal; precio: number; objetivo: number;
}) {
  const [cantidad, setCantidad] = useState("");
  const [extra, setExtra] = useState("");
  const [descuento, setDescuento] = useState("");
  const n = cantidad === "" ? unidades : leerNumero(cantidad) ?? 0;
  const pct = (leerNumero(descuento || "0") ?? -1) / 100;
  const r = simularVolumen(costo, unidades, n, leerNumero(extra || "0") ?? -1, canal, precio, pct, objetivo);
  return (
    <Panel titulo="Simular volumen" descripcion="Contamos tandas completas al precio del canal elegido. Esta simulación no cambia la receta ni el presupuesto.">
      <Campos>
        <Campo etiqueta="Piezas del pedido" name="volumen" numerico placeholder={String(unidades)} value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
        <Campo etiqueta="Costo único del pedido" name="pedido" numerico prefijo="$" placeholder="0" value={extra} onChange={(e) => setExtra(e.target.value)} />
        <Campo etiqueta="Descuento" name="rebaja" numerico sufijo="%" placeholder="0" value={descuento} onChange={(e) => setDescuento(e.target.value)} />
      </Campos>
      {r ? (
        <div className="mt-4 flex flex-col gap-2 text-sm" aria-live="polite">
          <p>{canal.nombre} · {r.placas} {r.placas === 1 ? "tanda" : "tandas"} de {unidades}</p>
          <p className="tabular font-semibold">{formatARS(r.precio)} por pieza · {formatARS(r.total)} en total</p>
          <p>Ganancia por pieza <b className="tabular">{formatARS(r.ganancia)}</b> · total <b className="tabular">{formatARS(r.gananciaTotal)}</b></p>
          <p className={!r.cumple ? "text-justo-fg" : "text-ink-muted"}>
            {r.descuentoMaximo == null ? `Para llegar a tu objetivo, cobrá al menos ${formatARS(Math.ceil(r.minimo))} por pieza.`
              : `Descuento máximo para tu objetivo · ${pctParaCampo(r.descuentoMaximo)}%`}
          </p>
          {!!canal.extras?.tramos.length && <p className="text-xs text-ink-muted">{r.cumple?"Alcanzás el objetivo.":"Este precio no cubre el objetivo."} El cargo cambia por tramo, verificá cada descuento.</p>}
        </div>
      ) : <p role="alert" className="mt-4 text-sm text-justo-fg">Revisá la cantidad entera, el costo y el descuento de 0 a menos de 100%.</p>}
    </Panel>
  );
}
