import { Suspense } from "react";
import Link from "next/link";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { Panel } from "@/components/ui/panel";
import { leerCanales } from "@/lib/datos/leer";
import { leerClientes } from "@/lib/datos/presupuestos";
import { hoyAR, sumarDias } from "@/lib/format";
import { leerItemCalculadora, precioItem } from "@/lib/item-calculadora";
import { NuevoPresupuesto } from "../formularios";

export const metadata = { title: "Nuevo presupuesto" };

export default function Page({ searchParams }: PageProps<"/presupuestos/nuevo">) {
  return (
    <>
      <Link href="/presupuestos" className="px-1 text-[13px] font-semibold text-ink-muted hover:text-ink">
        ← Presupuestos
      </Link>
      <Encabezado titulo="Nuevo presupuesto" bajada="Completá los datos y después agregá los productos." />
      <Suspense fallback={<CargandoPantalla />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/presupuestos/nuevo">["searchParams"] }) {
  const [params, clientes, canales] = await Promise.all([searchParams, leerClientes(), leerCanales()]);
  const item = leerItemCalculadora(params);
  if (Object.keys(params).some((k) => ["descripcion", "cantidad", "impresion", "insumos", "mult", "canal", "precio"].includes(k)) &&
    (!item || precioItem(item, canales) == null)) {
    return <Panel titulo="Revisá la cotización"><Link className="underline" href="/calculadora">Volvé a la calculadora para confirmar los datos y el canal.</Link></Panel>;
  }

  return (
    <Panel
      titulo="Datos del presupuesto"
      descripcion="El cliente se guarda para la próxima vez."
    >
      <NuevoPresupuesto inicial={clientes.find(c => c.id === params.cliente)} clientes={clientes} canales={canales} validoPorDefecto={sumarDias(hoyAR(), 15)} item={item} />
    </Panel>
  );
}
