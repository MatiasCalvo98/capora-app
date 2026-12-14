import { Suspense } from "react";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { leerCanales, leerImpresoras, leerInsumos, leerTaller } from "@/lib/datos/leer";
import { Calculadora } from "./calculadora";

export const metadata = { title: "Calculadora" };

export default function Page() {
  return (
    <>
      <Encabezado titulo="Calculadora" bajada="El costo real de una impresión y cuánto cobrarla, en venta directa y en cada canal." />
      <Suspense fallback={<CargandoPantalla />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  const [taller, impresoras, insumos, canales] = await Promise.all([leerTaller(), leerImpresoras(), leerInsumos(), leerCanales()]);
  return <Calculadora taller={taller} impresoras={impresoras} filamentos={insumos.filter((i) => i.tipo === "filamento")} canales={canales} />;
}
