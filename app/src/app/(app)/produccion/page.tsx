import { Suspense } from "react";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { produccion } from "@/lib/datos/produccion";
import { Tablero } from "./tablero";

export const metadata = { title: "Producción" };
export default function Page({ searchParams }: PageProps<"/produccion">) {
  return (
    <Suspense fallback={<CargandoPantalla />}>
      <Contenido filtro={searchParams} />
    </Suspense>
  );
}
async function Contenido({ filtro }: { filtro: PageProps<"/produccion">["searchParams"] }) {
  const { pedido, vista } = await filtro;
  return (
    <Tablero
      datos={await produccion()}
      pedido={typeof pedido === "string" ? pedido : ""}
      vista={typeof vista === "string" ? vista : ""}
    />
  );
}
