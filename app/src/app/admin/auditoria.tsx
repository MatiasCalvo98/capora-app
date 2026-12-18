import { acciones, fecha, type Accion, type Registro } from "./datos";

export const campo="min-w-0 rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-sm";
export function Auditoria({dato:r}:{dato:Registro}){
  return <div className="grid min-w-0 gap-1 py-4 text-sm wrap-anywhere">
    <b>{acciones[r.accion as Accion]} · {r.destino}</b>
    <p>{r.motivo}</p>
    <p className="text-xs text-ink-muted">{r.autor} · {fecha(r.fecha,true)}</p>
    {r.taller&&<p className="text-xs text-brand-text">{r.anterior?fecha(r.anterior):"Sin beneficio"} → {r.nuevo?fecha(r.nuevo):"Sin beneficio"}</p>}
  </div>;
}
