import { Suspense } from "react";
import Link from "next/link";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { Panel } from "@/components/ui/panel";
import { leerCanales, leerTaller } from "@/lib/datos/leer";
import { leerClientes } from "@/lib/datos/presupuestos";
import { formatARS, hoyAR, sumarDias } from "@/lib/format";
import { NuevoPresupuesto, type ItemDesdeCalculadora } from "../formularios";

export const metadata = { title: "Nuevo presupuesto" };

export default function Page({ searchParams }: PageProps<"/presupuestos/nuevo">) {
  return (
    <>
      <Link href="/presupuestos" className="px-1 text-[13px] font-semibold text-ink-muted hover:text-ink">
        ← Presupuestos
      </Link>
      <Encabezado titulo="Nuevo presupuesto" bajada="Primero los datos; después agregás los productos." />
      <Suspense fallback={<CargandoPantalla />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const numero = (v: string | string[] | undefined) => {
  const n = typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
};

async function Contenido({ searchParams }: { searchParams: PageProps<"/presupuestos/nuevo">["searchParams"] }) {
  const [params, clientes, canales] = await Promise.all([searchParams, leerClientes(), leerCanales(), leerTaller()]);

  // Ítem que llega desde la Calculadora.
  const precio = numero(params.precio);
  const item: ItemDesdeCalculadora | null =
    typeof params.descripcion === "string" && params.descripcion.trim() && precio
      ? { descripcion: params.descripcion.trim().slice(0, 200), precio, impresion: numero(params.impresion) ?? 0, insumos: numero(params.insumos) ?? 0 }
      : null;

  return (
    <Panel
      titulo="Datos del presupuesto"
      descripcion={item ? `Se agrega "${item.descripcion}" a ${formatARS(item.precio)} desde la Calculadora.` : "El cliente se guarda para la próxima vez."}
    >
      <NuevoPresupuesto clientes={clientes} canales={canales} validoPorDefecto={sumarDias(hoyAR(), 15)} item={item} />
    </Panel>
  );
}
