import { Suspense } from "react";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { Panel } from "@/components/ui/panel";
import { leerImpresoras, leerTaller } from "@/lib/datos/leer";
import { NuevoProducto } from "../formularios";

export const metadata = { title: "Nuevo producto" };

export default function Page() {
  return (
    <>
      <Encabezado titulo="Nuevo producto" bajada="Primero los datos de la placa; en el paso siguiente armás la receta y los precios." />
      <Suspense fallback={<CargandoPantalla />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  const [impresoras, taller] = await Promise.all([leerImpresoras(), leerTaller()]);
  return (
    <Panel
      descripcion={
        <>
          Pronto vas a poder <b className="font-semibold text-ink">importar un archivo .3mf</b> y que el tiempo y los gramos se completen solos.
        </>
      }
    >
      <NuevoProducto impresoras={impresoras} reservaTaller={taller.reservaFallas} />
    </Panel>
  );
}
