import { Suspense } from "react";
import Link from "next/link";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { Panel } from "@/components/ui/panel";
import { buttonVariants } from "@/components/ui/button";
import { leerPedidos } from "@/lib/datos/pedidos";
import { leerClientes } from "@/lib/datos/presupuestos";
import { hoyAR } from "@/lib/format";
import { indicadores, type Pedido } from "@/lib/pedidos";
import { Lista } from "./lista";
import { Ficha } from "./ficha";

export const metadata = { title: "Clientes" };

export default function Page() {
  return <Suspense fallback={<CargandoPantalla />}><Contenido /></Suspense>;
}

async function Contenido() {
  const [clientes, pedidos] = await Promise.all([leerClientes(), leerPedidos()]);
  const hoy = hoyAR();
  const porCliente = new Map<string,Pedido[]>();
  for (const p of pedidos) {
    if (!p.cliente) continue;
    const id = p.cliente.id;
    if (!porCliente.has(id)) porCliente.set(id,[]);
    porCliente.get(id)!.push(p);
  }
  const filas = clientes.map(({id,nombre,contacto,origen}) => {
    const trabajos = porCliente.get(id) ?? [];
    const { pendiente, comprado } = indicadores(trabajos,hoy);
    return { id,nombre,contacto,origen, cantidad: trabajos.length, pendiente, comprado };
  });
  return <>
    <Encabezado titulo="Clientes" bajada="Contactos, historial de trabajos y saldos de tu taller."
      acciones={<Link href="/presupuestos/nuevo" className={buttonVariants({variant:"primary"})}>Nuevo presupuesto</Link>} />
    <details className="glass rounded-[22px] px-5 py-4">
      <summary className="cursor-pointer text-sm font-semibold">Nuevo cliente</summary>
      <div className="mt-4"><Ficha /></div>
    </details>
    <Panel titulo={clientes.length === 1 ? "1 cliente" : clientes.length + " clientes"}>
      <Lista clientes={filas} />
    </Panel>
  </>;
}
