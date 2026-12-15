import { Suspense } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Encabezado } from "@/components/app/encabezado";
import { buttonVariants } from "@/components/ui/button";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { leerPedidos } from "@/lib/datos/pedidos";
import { formatImporte, hoyAR } from "@/lib/format";
import { indicadores } from "@/lib/pedidos";
import { Tablero } from "./tablero";

export const metadata = { title: "Pedidos" };

export default function Page() {
  return <Suspense fallback={<CargandoPantalla />}><Contenido /></Suspense>;
}

async function Contenido() {
  const pedidos = await leerPedidos();
  const hoy = hoyAR();
  const r = indicadores(pedidos, hoy);
  return <>
    <Encabezado titulo="Pedidos" bajada={`${r.activos} en curso · ${formatImporte(r.pendiente)} por cobrar`}
      acciones={<Link href="/presupuestos" className={buttonVariants({ variant: "primary" })}>
        <FileText className="size-4" aria-hidden /> Desde presupuesto
      </Link>} />
    <Tablero pedidos={pedidos} hoy={hoy} />
  </>;
}
