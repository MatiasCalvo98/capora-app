import { Suspense } from "react";
import Link from "next/link";
import { ColorInsumo } from "@/components/app/color-insumo";
import { Encabezado } from "@/components/app/encabezado";
import { Variacion } from "@/components/app/variacion";
import { buttonVariants } from "@/components/ui/button";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { Panel, Vacio } from "@/components/ui/panel";
import { leerInventario } from "@/lib/datos/inventario";
import { Balance, Bobina, IndicadoresStock } from "./stock";
import type { Insumo, TipoInsumo } from "@/lib/datos/tipos";
import { formatARS } from "@/lib/format";

export const metadata = { title: "Insumos" };

const GRUPOS: { tipo: TipoInsumo; titulo: string }[] = [
  { tipo: "filamento", titulo: "Filamentos" },
  { tipo: "insumo", titulo: "Insumos" },
  { tipo: "packaging", titulo: "Packaging" },
];

export default function Insumos() {
  return (
    <>
      <Encabezado
        titulo="Insumos"
        bajada="Precios, reservas y materiales disponibles para imprimir."
        acciones={
          <Link href="/insumos/nuevo" className={buttonVariants({ variant: "primary" })}>
            Nuevo insumo
          </Link>
        }
      />
      <Suspense fallback={<CargandoPantalla />}>
        <Contenido />
      </Suspense>
    </>
  );
}

const precioPorUnidad = (i: Insumo) => {
  if (i.precioUnidad == null) return "Sin precio";
  return i.unidad === "g" ? `${formatARS(i.precioUnidad * 1000)}/kg` : `${formatARS(i.precioUnidad)}/${i.unidad}`;
};

async function Contenido() {
  const inv = await leerInventario();
  const insumos = [...inv.porId.values()].filter(i => i.activo);
  if (insumos.length === 0) {
    return (
      <Panel>
        <Vacio
          titulo="Todavía no cargaste insumos"
          accion={
            <Link href="/insumos/nuevo" className={buttonVariants({ variant: "primary", size: "sm" })}>
              Cargar el primero
            </Link>
          }
        >
          Empezá por los filamentos que más usás: con el precio de la bobina, Capora calcula cuánto cuesta cada gramo.
        </Vacio>
      </Panel>
    );
  }

  return (
    <>
      <IndicadoresStock inv={inv} />
      {GRUPOS.map(({ tipo, titulo }) => {
        const lista = insumos.filter((i) => i.tipo === tipo);
        if (lista.length === 0) return null;
        return (
          <Panel key={tipo} titulo={titulo}>
            <ul className="m-0 list-none p-0">
              {lista.map((i) => (
                <li key={i.id} className="border-t border-line first:border-t-0">
                  <Link href={`/insumos/${i.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 py-3 sm:grid-cols-[minmax(0,1fr)_130px_120px_64px]">
                    <span className="flex min-w-0 items-center gap-3">
                      {i.tipo==="filamento" ? <Bobina color={i.colorHex} /> : <ColorInsumo insumo={i} />}
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{i.nombre}</span>
                        <span className="block text-xs text-ink-muted">
                          {[i.material, `De a ${i.presentacion.toLocaleString("es-AR")} ${i.unidad}`].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </span>
                    <span className="tabular text-right text-sm">{i.precios[0] ? formatARS(i.precios[0].precioPresentacion) : "—"}</span>
                    <span className="tabular hidden text-right text-sm text-ink-muted sm:block">{precioPorUnidad(i)}</span>
                    <span className="hidden text-right text-sm sm:block">
                      <Variacion valor={i.variacion} />
                    </span>
                    <div className="col-span-full">
                      {inv.stock.has(i.id) ? <Balance s={inv.stock.get(i.id)!} /> :
                        <span className="text-xs font-medium text-brand-text">Activar inventario →</span>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        );
      })}
    </>
  );
}
