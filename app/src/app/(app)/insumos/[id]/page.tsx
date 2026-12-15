import { StockInsumo } from "../stock";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ColorInsumo } from "@/components/app/color-insumo";
import { Encabezado } from "@/components/app/encabezado";
import { Variacion } from "@/components/app/variacion";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { Panel } from "@/components/ui/panel";
import { leerInsumos } from "@/lib/datos/leer";
import { TIPO_TEXTO } from "@/lib/datos/tipos";
import { formatARS } from "@/lib/format";
import { EditarInsumo, NuevoPrecio } from "../formularios";

const fecha = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" });

export default function Page({ params }: PageProps<"/insumos/[id]">) {
  return (
    <Suspense fallback={<CargandoPantalla />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/insumos/[id]">["params"] }) {
  const { id } = await params;
  const insumo = (await leerInsumos(true)).find((i) => i.id === id);
  if (!insumo) notFound();
  const hoy = insumo.precios[0];

  return (
    <>
      <Link href="/insumos" className="px-1 text-[13px] font-semibold text-ink-muted hover:text-ink">← Insumos</Link>
      <Encabezado
        titulo={insumo.nombre}
        bajada={
          <span className="inline-flex items-center gap-2">
            <ColorInsumo insumo={insumo} />
            {TIPO_TEXTO[insumo.tipo]}
            {insumo.material ? ` · ${insumo.material}` : ""}
            {insumo.activo ? "" : " · Archivado"}
          </span>
        }
      />
      <StockInsumo i={insumo} />
      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-5">
          <Panel
            titulo="Precio de hoy"
            descripcion={
              hoy
                ? `${formatARS(hoy.precioPresentacion)} por ${insumo.presentacion.toLocaleString("es-AR")} ${insumo.unidad} · ${
                    insumo.unidad === "g" ? `${formatARS((insumo.precioUnidad ?? 0) * 1000)} el kilo` : `${formatARS(insumo.precioUnidad ?? 0)} cada ${insumo.unidad}`
                  }`
                : "Todavía no tiene precio."
            }
          >
            <NuevoPrecio insumo={insumo} />
          </Panel>
          <Panel titulo="Datos">
            <EditarInsumo insumo={insumo} />
          </Panel>
        </div>
        <Panel titulo="Historial de precios" className="flex-[1_1_280px]">
          <ol className="m-0 list-none p-0">
            {insumo.precios.map((p, i) => {
              const anterior = insumo.precios[i + 1];
              const variacion = anterior && anterior.precioPresentacion > 0 ? p.precioPresentacion / anterior.precioPresentacion - 1 : null;
              return (
                <li key={p.id} className="flex items-baseline justify-between gap-3 border-t border-line py-3 first:border-t-0">
                  <span>
                    <span className="tabular block text-sm font-semibold">{formatARS(p.precioPresentacion)}</span>
                    <span className="block text-xs text-ink-muted">
                      {fecha.format(new Date(p.vigenteDesde))}
                      {p.fuente ? ` · ${p.fuente}` : ""}
                    </span>
                  </span>
                  <span className="text-sm">
                    <Variacion valor={variacion} />
                  </span>
                </li>
              );
            })}
          </ol>
        </Panel>
      </div>
    </>
  );
}
