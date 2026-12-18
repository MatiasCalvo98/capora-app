import { Suspense } from "react";
import Link from "next/link";
import { Encabezado } from "@/components/app/encabezado";
import { buttonVariants } from "@/components/ui/button";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { MarginChip } from "@/components/ui/margin-chip";
import { Panel, Vacio } from "@/components/ui/panel";
import { leerCatalogo } from "@/lib/datos/leer";
import { formatARS, formatDuracion } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Catálogo" };

export default function Catalogo({ searchParams }: PageProps<"/catalogo">) {
  return (
    <>
      <Encabezado
        titulo="Catálogo"
        bajada="Cada producto con su costo de hoy y lo que te deja en cada canal."
        acciones={<div className="flex flex-wrap gap-2">
          <Link href="/tienda" className={buttonVariants()}>Mi tienda</Link>
          <Link href="/catalogo/nuevo" className={buttonVariants({ variant: "primary" })}>
            Nuevo producto
          </Link></div>
        }
      />
      <Suspense fallback={<CargandoPantalla />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/catalogo">["searchParams"] }) {
  const [{ canal: canalParam }, { productos, canales, insumos, impresoras }] = await Promise.all([searchParams, leerCatalogo()]);

  if (productos.length === 0) {
    const falta = [
      impresoras.length === 0 && { href: "/ajustes", texto: "una impresora en Ajustes" },
      canales.length === 0 && { href: "/ajustes", texto: "tus canales de venta en Ajustes" },
      insumos.length === 0 && { href: "/insumos/nuevo", texto: "tus insumos" },
    ].filter(Boolean) as { href: string; texto: string }[];
    return (
      <Panel>
        <Vacio
          titulo="Todavía no hay productos"
          accion={
            <Link href="/catalogo/nuevo" className={buttonVariants({ variant: "primary", size: "sm" })}>
              Cargar el primero
            </Link>
          }
        >
          {falta.length > 0 ? (
            <>
              Para que el costo salga completo, conviene cargar antes{" "}
              {falta.map((f, i) => (
                <span key={f.texto}>
                  {i > 0 ? (i === falta.length - 1 ? " y " : ", ") : ""}
                  <Link href={f.href} className="font-semibold text-ink underline underline-offset-[3px]">
                    {f.texto}
                  </Link>
                </span>
              ))}
              .
            </>
          ) : (
            "Cargá un producto con su receta y Capora calcula el costo, el margen y el precio sugerido."
          )}
        </Vacio>
      </Panel>
    );
  }

  const canalElegido = canales.find((c) => c.id === canalParam) ?? canales[0] ?? null;

  return (
    <Panel
      titulo={`${productos.length} ${productos.length === 1 ? "producto" : "productos"}`}
      acciones={
        canales.length > 1 ? (
          <nav aria-label="Canal" className="flex flex-wrap gap-1 rounded-full bg-surface-sunken p-1">
            {canales.map((c) => (
              <Link
                key={c.id}
                href={`/catalogo?canal=${c.id}`}
                aria-current={c.id === canalElegido?.id ? "true" : undefined}
                className={cn(
                  "rounded-full px-3 py-1.5 text-[13px]",
                  c.id === canalElegido?.id ? "bg-glass-strong font-semibold text-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                {c.nombre}
              </Link>
            ))}
          </nav>
        ) : null
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm leading-5">
          <thead>
            <tr className="text-left text-xs text-ink-muted">
              <th className="py-2 font-medium">Producto</th>
              <th className="py-2 text-right font-medium">Costo/u</th>
              <th className="py-2 text-right font-medium">Precio</th>
              <th className="py-2 pl-4 text-right font-medium">Rinde</th>
              <th className="py-2 text-right font-medium">Ganancia/h</th>
            </tr>
          </thead>
          <tbody>
            {productos.map((p) => {
              const enCanal = p.canales.find((c) => c.canal.id === canalElegido?.id);
              return (
                <tr key={p.producto.id} className="border-t border-line">
                  <td className="py-3">
                    <Link href={`/catalogo/${p.producto.id}`} className="font-semibold hover:underline hover:underline-offset-[3px]">
                      {p.producto.nombre}
                    </Link>
                    <div className="text-xs text-ink-muted">
                      {p.producto.unidadesPorPlaca > 1 ? `Placa de ${p.producto.unidadesPorPlaca}` : "1 por placa"}
                      {p.producto.minutosImpresion > 0 ? ` · ${formatDuracion(p.producto.minutosImpresion)}` : ""}
                      {p.lineas.length === 0 ? " · Sin receta" : ""}
                      {p.sinPrecio.length > 0 ? " · Falta algún precio" : ""}
                    </div>
                  </td>
                  <td className="tabular text-right">{formatARS(p.costo.porUnidad)}</td>
                  <td className="tabular text-right">{enCanal?.precio != null ? formatARS(enCanal.precio) : <span className="text-ink-subtle">—</span>}</td>
                  <td className="pl-4 text-right">
                    {enCanal?.estado ? (
                      <MarginChip estado={enCanal.estado} multiplicador={enCanal.multiplicador} />
                    ) : enCanal?.sugerido != null ? (
                      <span className="tabular text-xs text-ink-muted">Sugerido {formatARS(enCanal.sugerido)}</span>
                    ) : (
                      <span className="text-ink-subtle">—</span>
                    )}
                  </td>
                  <td className={cn("tabular text-right", (enCanal?.porHora ?? 0) < 0 && "text-norinde-fg")}>
                    {enCanal?.porHora != null && p.producto.minutosImpresion > 0 ? formatARS(enCanal.porHora) : <span className="text-ink-subtle">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
