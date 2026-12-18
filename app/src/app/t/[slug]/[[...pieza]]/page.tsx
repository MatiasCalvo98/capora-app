import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { ruta, publica } from "@/lib/tienda";
import { Vidriera } from "./vidriera";

type Props = { params: Promise<{ slug: string; pieza?: string[] }> };
const leer = cache(async (slug: string) => {
  if (!ruta.safeParse(slug).success) notFound();
  const db = await crearClienteServidor();
  const { data, error } = await db.rpc("tienda_ver", { ruta: slug });
  if (error) throw Error("No se pudo consultar la tienda");
  if (!data) notFound();
  return publica.parse(data);
});
async function abrir({ params }: Props) {
  await io();
  const { slug, pieza } = await params;
  const tienda = await leer(slug);
  const producto = tienda.productos.find((x) => x.id === pieza?.[0]);
  if (pieza && (!producto || pieza.length !== 1)) notFound();
  return { tienda, producto };
}
export async function generateMetadata(props: Props) {
  const { tienda, producto } = await abrir(props);
  return {
    title: { absolute: producto ? producto.nombre + " · " + tienda.nombre : tienda.nombre },
    description: producto?.descripcion || tienda.bio || "Conocé nuestras piezas impresas en 3D",
  };
}
export default function Page(props: Props) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-ink-muted">Abriendo tienda…</p>}>
      <Contenido {...props} />
    </Suspense>
  );
}
async function Contenido(props: Props) {
  const { tienda, producto } = await abrir(props);
  return <Vidriera key={producto?.id ?? tienda.slug} t={tienda} producto={producto} />;
}
