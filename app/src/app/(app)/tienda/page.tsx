import { Suspense } from "react";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { leerCatalogo, sesion } from "@/lib/datos/leer";
import { leerPlan } from "@/lib/datos/suscripcion";
import { aCentavos } from "@/lib/numeros";
import { Editor } from "./editor";

export const metadata = { title: "Tienda" };
export default function Tienda({ searchParams }: PageProps<"/tienda">) {
  return (
    <>
      <Encabezado titulo="Tienda" bajada="Publicá tus piezas y recibí consultas desde un solo enlace." />
      <Suspense fallback={<CargandoPantalla />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
async function Contenido({ searchParams }: Pick<PageProps<"/tienda">, "searchParams">) {
  const { producto, pagina } = await searchParams;
  const indice = typeof pagina === "string" && /^\d{1,6}$/.test(pagina) ? Number(pagina) : 0;
  const { supabase, tallerId } = await sesion();
  const [{ data, error }, { productos, taller, insumos }, plan] = await Promise.all([
    supabase.rpc("tienda_gestion", { t: tallerId, d: { accion: "leer", pagina: indice } }),
    leerCatalogo(),
    leerPlan(),
  ]);
  if (error || !data)
    return <p role="alert">No pudimos abrir la tienda. Revisá la conexión e intentá de nuevo.</p>;
  return (
    <Editor
      key={String(pagina ?? producto ?? "")}
      pagina={pagina === undefined ? undefined : indice}
      inicial={typeof producto === "string" ? producto : undefined}
      panelDatos={data}
      nombre={taller.nombre}
      pro={plan.pro}
      propietario={plan.duenio}
      colores={insumos.filter((i) => i.tipo === "filamento").map((i) => ({ nombre: i.nombre, hex: i.colorHex }))}
      productos={productos.map(({ producto: p, costo, lineas, sinPrecio, impresora }) => ({
        id: p.id,
        nombre: p.nombre,
        descripcion: p.descripcion ?? "",
        precio: p.precioDirecto ? aCentavos(p.precioDirecto) : null,
        costo: aCentavos(costo.unidad.impresion) + aCentavos(costo.unidad.insumos),
        incompleto: !!sinPrecio.length || (!impresora && p.minutosImpresion > 0),
        material: [
          ...new Set(lineas.map((l) => insumos.find((i) => i.id === l.insumoId)?.material).filter(Boolean)),
        ].join(", "),
      }))}
    />
  );
}
