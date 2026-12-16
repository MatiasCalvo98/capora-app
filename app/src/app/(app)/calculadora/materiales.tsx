import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo, Selector } from "@/components/ui/campo";
import { Panel } from "@/components/ui/panel";
import type { Insumo } from "@/lib/datos/tipos";
import { formatARS } from "@/lib/format";
import { numParaCampo } from "@/lib/numeros";
import type { FilamentoUsado } from "@/lib/tresmf";

export type Fila = {
  id: number;
  origen?: FilamentoUsado;
  indice?: number;
  insumoId: string;
  cantidad: string;
  precioKg: string;
  filamento: boolean;
};

export function nuevaFila(id: number, filamento: boolean, origen?: FilamentoUsado): Fila {
  return { id, filamento, origen, insumoId: "", cantidad: numParaCampo(origen?.gramos), precioKg: "" };
}

export function Materiales({ filas, cambiar, insumos, agregar }: {
  filas: Fila[];
  cambiar: (filas: Fila[]) => void;
  insumos: Insumo[];
  agregar: (filamento: boolean) => void;
}) {
  const opciones = insumos.filter((i) => i.tipo !== "filamento");
  const bobinas = insumos.filter((i) => i.tipo === "filamento" && i.unidad === "g");
  return (
    <Panel titulo="Materiales" descripcion="Asigná cada filamento a una bobina del taller. Las cantidades corresponden a toda la impresión.">
      <div className="divide-y divide-line">
        {filas.map((f) => {
          const lista = f.filamento ? bobinas : opciones;
          const insumo = lista.find((i) => i.id === f.insumoId);
          const actualizar = (cambio: Partial<Fila>) => cambiar(filas.map((l) => l === f ? { ...f, ...cambio } : l));
          const manual = f.insumoId === "manual";
          return (
            <div key={f.id} className="flex flex-col gap-2.5 py-4 first:pt-0">
              <div className="flex items-center gap-2">
                {f.origen && <span aria-hidden className="size-3.5 rounded-full border border-line-strong" style={{ background: f.origen.color }} />}
                <span className="flex-1 text-sm font-semibold">
                  {f.origen ? `Filamento ${f.origen.indice} · ${f.origen.tipo || "Sin tipo"}` : f.filamento ? f.indice ? "Filamento " + f.indice : "Filamento" : "Insumo o packaging"}
                </span>
                {f.origen && <span className="tabular text-xs text-ink-muted">{numParaCampo(f.origen.gramos)} g</span>}
                {(!f.filamento || filas.filter((l) => l.filamento).length > 1) && (
                  <button type="button" className="rounded-full p-2 text-ink-muted hover:bg-surface-sunken" aria-label="Quitar material"
                    onClick={() => cambiar(filas.filter((l) => l !== f))}><X aria-hidden className="size-4" /></button>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                <Selector etiqueta={f.filamento ? "Bobina" : "Insumo"} name={`material-${f.id}`} className="flex-[3_1_220px]"
                  value={f.insumoId} onChange={(e) => actualizar({ insumoId: e.target.value })}>
                  <option value="">Elegí…</option>
                  {lista.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre} · {i.precioUnidad == null ? "Sin precio" : f.filamento ? `${formatARS(i.precioUnidad * 1000)}/kg` : `${formatARS(i.precioUnidad)}/${i.unidad}`}
                    </option>
                  ))}
                  {f.filamento && <option value="manual">Precio a mano</option>}
                </Selector>
                <Campo etiqueta={f.filamento ? "Gramos" : "Cantidad"} name={`cantidad-${f.id}`} numerico className="flex-[1_1_110px]"
                  sufijo={f.filamento ? "g" : insumo?.unidad} value={f.cantidad} onChange={(e) => actualizar({ cantidad: e.target.value })} />
                {manual && <Campo etiqueta="Precio por kilo" name={`kg-${f.id}`} numerico prefijo="$" className="flex-[1_1_140px]"
                  value={f.precioKg} onChange={(e) => actualizar({ precioKg: e.target.value })} />}
              </div>
              {insumo && insumo.precioUnidad == null && <p role="status" className="rounded-md bg-justo-bg px-3 py-2 text-xs text-justo-fg">Falta el precio de {insumo.nombre}. Cargalo en Insumos.</p>}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={() => agregar(true)}>Agregar filamento</Button>
        {opciones.length > 0 && <Button type="button" size="sm" onClick={() => agregar(false)}>Agregar insumo</Button>}
      </div>
    </Panel>
  );
}
