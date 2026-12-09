import { Encabezado } from "@/components/app/encabezado";
import { Aviso } from "@/components/ui/aviso";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/components/ui/kpi-card";
import { MarginChip } from "@/components/ui/margin-chip";
import { estadoMargen, gananciaPorHora, margenCanal } from "@/lib/costos";
import { entregas, mercadoLibre, productos } from "@/lib/demo";
import { formatARS } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function Inicio() {
  const filas = productos.map((p) => {
    const m = margenCanal(p.precioML, p.costoUnidad, mercadoLibre);
    return { ...p, ...m, estado: estadoMargen(m.margen), porHora: gananciaPorHora(m.ganancia, p.unidadesPorPlaca, p.minutosPlaca) };
  });
  const margenPromedio = filas.reduce((s, f) => s + f.margen, 0) / filas.length;
  const mejor = [...filas].sort((a, b) => b.porHora - a.porHora)[0];

  return (
    <>
      <Encabezado
        titulo="Buen día"
        bajada="Martes 9 de diciembre · 3 pedidos para esta semana"
        acciones={
          <>
            <label htmlFor="buscar" className="sr-only">Buscar</label>
            <input id="buscar" type="search" placeholder="Buscar productos o pedidos" className="glass-strong w-[260px] max-w-full rounded-full border-line-strong px-[18px] py-3 text-sm" />
            <Button variant="primary">Nuevo presupuesto</Button>
          </>
        }
      />

      <Aviso titulo="El PLA negro subió 12%." accion={<Button size="sm">Revisar precios</Button>}>
        14 productos quedaron por debajo de tu margen objetivo.
      </Aviso>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
        <KpiCard label="Facturado en diciembre" value={formatARS(412300)} note="+18% vs. noviembre" tone="positive" />
        <KpiCard label="Cobrado" value={formatARS(338900)} note="82% de lo facturado" />
        <KpiCard label="Margen promedio en ML" value={`${Math.round(margenPromedio * 100)}%`} note="Objetivo 30%" tone={margenPromedio >= 0.3 ? "positive" : "neutral"} />
        <KpiCard label="Ganancia por hora de impresora" value={`${formatARS(mejor.porHora)}/h`} note={`Mejor: ${mejor.nombre.toLowerCase()}`} />
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section className="solid min-w-0 flex-[999_1_560px] rounded-[24px] px-6 py-[22px]">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="m-0 text-[17px] leading-6 font-semibold tracking-[-0.01em]">Catálogo · más vendidos</h2>
            <a href="/catalogo" className="text-[13px] font-semibold underline underline-offset-[3px]">Ver los 38 productos</a>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-sm leading-5">
              <thead>
                <tr className="text-left text-xs text-ink-muted">
                  <th className="py-2 font-medium">Producto</th>
                  <th className="py-2 text-right font-medium">Costo/u</th>
                  <th className="py-2 text-right font-medium">Precio ML</th>
                  <th className="py-2 pl-4 text-right font-medium">Margen ML</th>
                  <th className="py-2 text-right font-medium">Ganancia/h</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.id} className="border-t border-line">
                    <td className="py-3">
                      <div className="font-semibold">{f.nombre}</div>
                      <div className="text-xs text-ink-muted">{f.receta}</div>
                    </td>
                    <td className="tabular text-right">{formatARS(f.costoUnidad)}</td>
                    <td className="tabular text-right">{formatARS(f.precioML)}</td>
                    <td className="pl-4 text-right"><MarginChip estado={f.estado} margen={f.margen} /></td>
                    <td className={cn("tabular text-right", f.porHora < 0 && "text-norinde-fg")}>{formatARS(f.porHora)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="solid flex flex-[1_1_260px] flex-col gap-1 rounded-[24px] px-5 py-[22px]">
          <h2 className="mb-2 text-[17px] leading-6 font-semibold tracking-[-0.01em]">Próximas entregas</h2>
          {entregas.map((e) => (
            <div key={e.cliente} className="flex gap-3 border-t border-line py-3">
              <span className="tabular flex w-11 flex-none flex-col items-center rounded-sm bg-surface-sunken py-1.5 text-[11px] leading-[14px] text-ink-muted">
                {e.dia}
                <span className="text-base leading-5 text-ink">{e.fecha}</span>
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold">{e.cliente}</div>
                <div className="text-xs leading-[17px] text-ink-muted">{e.detalle}</div>
              </div>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
