import { Suspense } from "react";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { leerCanales, leerImpresoras, leerInsumos, leerTaller } from "@/lib/datos/leer";
import { Guia } from "./guia";

export const metadata = { title: "Primeros pasos" };

export default function Empezar() {
  return <>
    <Encabezado titulo="Primeros pasos" bajada="Revisá los datos antes de guardar cada paso. Podés cambiarlos después en tu taller."/>
    <Suspense fallback={<CargandoPantalla/>}><Contenido/></Suspense>
  </>;
}

async function Contenido() {
  const [taller, impresoras, insumos, canales] = await Promise.all([leerTaller(), leerImpresoras(), leerInsumos(), leerCanales()]);
  return <Guia taller={taller} impresoras={impresoras} insumos={insumos} canales={canales}/>;
}
