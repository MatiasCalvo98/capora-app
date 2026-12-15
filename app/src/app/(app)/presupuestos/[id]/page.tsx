import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileDown } from "lucide-react";
import { Encabezado } from "@/components/app/encabezado";
import { EstadoPresupuestoChip } from "@/components/app/estado-presupuesto";
import { buttonVariants } from "@/components/ui/button";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { MarginChip } from "@/components/ui/margin-chip";
import { Panel, Vacio } from "@/components/ui/panel";
import { leerCatalogo } from "@/lib/datos/leer";
import { leerClientes, leerPresupuesto } from "@/lib/datos/presupuestos";
import { formatARS, formatFecha, formatPct, hoyAR } from "@/lib/format";
import { calcularPresupuesto, textoWhatsapp } from "@/lib/presupuesto";
import {
  AgregarItemMedida,
  AgregarProducto,
  BorrarPresupuesto,
  CambiarEstado,
  CompartirWhatsapp,
  EditarPresupuesto,
  NumeroItem,
  QuitarItem,
} from "../formularios";

export const metadata = { title: "Presupuesto" };

export default function Page({ params }: PageProps<"/presupuestos/[id]">) {
  return (
    <Suspense fallback={<CargandoPantalla />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({
  params,
}: {
  params: PageProps<"/presupuestos/[id]">["params"];
}) {
  const { id } = await params;
  const [p, catalogo, clientes] = await Promise.all([
    leerPresupuesto(id),
    leerCatalogo(),
    leerClientes(),
  ]);
  if (!p) notFound();
  const { taller, canales, productos } = catalogo;
  const canal = p.canalHistorico ?? canales.find((c) => c.id === p.canalId) ?? null;
  const r = calcularPresupuesto(p.items, {
    ...p,
    canal,
    multObjetivo: taller.multObjetivo,
    multMinimo: taller.multMinimo,
  });
  const vencido = p.validoHasta != null && p.validoHasta < hoyAR();
  const whatsapp = textoWhatsapp({
    taller: taller.nombre,
    numero: p.numero,
    cliente: p.cliente?.nombre ?? null,
    items: r.lineas,
    descuento: r.descuento,
    descuentoPct: p.descuentoPct,
    total: r.total,
    sena: r.sena,
    senaPct: p.senaPct,
    validoHasta: p.validoHasta,
    notas: p.notas,
    formatear: formatARS,
    fecha: formatFecha,
  });

  return (
    <>
      <Link
        href="/presupuestos"
        className="px-1 text-[13px] font-semibold text-ink-muted hover:text-ink"
      >
        ← Presupuestos
      </Link>
      <Encabezado
        titulo={`Presupuesto N.º ${p.numero}`}
        bajada={
          <span className="inline-flex flex-wrap items-center gap-2">
            <EstadoPresupuestoChip estado={p.estado} vencido={vencido} />
            {[
              p.cliente?.nombre ?? "Sin cliente",
              canal?.nombre ?? "Venta directa",
              `creado el ${formatFecha(p.creado)}`,
            ].join(" · ")}
          </span>
        }
        acciones={
          p.items.length > 0 ? (
            <a
              href={`/presupuestos/${p.id}/pdf`}
              className={buttonVariants({ variant: "primary" })}
            >
              <FileDown className="size-4" aria-hidden />
              Descargar PDF
            </a>
          ) : null
        }
      />

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          <Panel
            titulo="Ítems"
            descripcion="Cambiá la cantidad o el precio y salí del campo para guardarlo. El multiplicador ya descuenta el descuento y las comisiones del canal."
          >
            {p.items.length === 0 ? (
              <div className="mb-5">
                <Vacio titulo="Todavía no tiene ítems">
                  {productos.length === 0 ? (
                    <>
                      Agregá un ítem a medida abajo, o cargá productos en el{" "}
                      <Link
                        href="/catalogo"
                        className="font-semibold text-ink underline underline-offset-[3px]"
                      >
                        Catálogo
                      </Link>
                      .
                    </>
                  ) : (
                    "Agregá productos del catálogo con su precio del canal, o un ítem a medida."
                  )}
                </Vacio>
              </div>
            ) : (
              <>
                {/* Celular: una tarjeta por ítem. */}
                <ul className="m-0 mb-5 flex list-none flex-col p-0 sm:hidden">
                  {r.lineas.map((l) => (
                    <li
                      key={l.id}
                      className="flex flex-col gap-2 border-t border-line py-3 first:border-t-0"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold">{l.descripcion}</div>
                          {l.estado ? (
                            <MarginChip
                              estado={l.estado}
                              multiplicador={l.multiplicador}
                              className="mt-1"
                            />
                          ) : (
                            <span className="text-xs text-ink-subtle">
                              {l.productoId == null
                                ? "A medida · sin costo"
                                : "Sin costo"}
                            </span>
                          )}
                        </div>
                        <QuitarItem itemId={l.id} nombre={l.descripcion} />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex items-center">
                          <NumeroItem
                            itemId={l.id}
                            campo="cantidad"
                            valor={l.cantidad}
                            etiqueta={`Cantidad de ${l.descripcion}`}
                            className="w-12"
                            vista="tarjeta"
                          />
                          <span className="px-1 text-ink-muted">×</span>
                          <NumeroItem
                            itemId={l.id}
                            campo="precio"
                            valor={l.precioUnitario}
                            prefijo="$"
                            etiqueta={`Precio de ${l.descripcion}`}
                            className="w-24"
                            vista="tarjeta"
                          />
                        </span>
                        <span className="tabular font-semibold">
                          {formatARS(l.subtotal)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mb-5 hidden overflow-x-auto sm:block">
                  <table className="w-full min-w-[600px] border-collapse text-sm leading-5">
                    <thead>
                      <tr className="text-left text-xs text-ink-muted">
                        <th className="pb-2 font-medium">Ítem</th>
                        <th className="pb-2 text-right font-medium">Cant.</th>
                        <th className="pb-2 text-right font-medium">
                          Precio unit.
                        </th>
                        <th className="pb-2 text-right font-medium">
                          Subtotal
                        </th>
                        <th className="pb-2 pl-3 font-medium">Rinde</th>
                        <th className="pb-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {r.lineas.map((l) => (
                        <tr key={l.id} className="border-t border-line">
                          <td className="py-2 pr-2">
                            {l.descripcion}
                            {l.productoId == null ? (
                              <span className="block text-xs text-ink-subtle">
                                A medida
                              </span>
                            ) : null}
                          </td>
                          <td className="py-2 text-right">
                            <NumeroItem
                              itemId={l.id}
                              campo="cantidad"
                              valor={l.cantidad}
                              etiqueta={`Cantidad de ${l.descripcion}`}
                              className="w-14"
                            />
                          </td>
                          <td className="py-2 text-right">
                            <NumeroItem
                              itemId={l.id}
                              campo="precio"
                              valor={l.precioUnitario}
                              prefijo="$"
                              etiqueta={`Precio de ${l.descripcion}`}
                              className="w-24"
                            />
                          </td>
                          <td className="tabular py-2 pl-2 text-right font-semibold">
                            {formatARS(l.subtotal)}
                          </td>
                          <td className="py-2 pl-3">
                            {l.estado ? (
                              <MarginChip
                                estado={l.estado}
                                multiplicador={l.multiplicador}
                              />
                            ) : (
                              <span className="text-xs text-ink-subtle">
                                Sin costo
                              </span>
                            )}
                          </td>
                          <td className="py-2 text-right">
                            <QuitarItem itemId={l.id} nombre={l.descripcion} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {productos.length > 0 ? (
              <AgregarProducto
                presupuestoId={p.id}
                productos={productos.map((x) => ({
                  id: x.producto.id,
                  nombre: x.producto.nombre,
                }))}
              />
            ) : null}
            <details className="mt-4 rounded-lg border border-line px-4 py-3 open:pb-5">
              <summary className="cursor-pointer text-sm font-semibold">
                + Ítem a medida
              </summary>
              <div className="pt-4">
                <AgregarItemMedida presupuestoId={p.id} />
              </div>
            </details>
          </Panel>

          <Panel
            titulo="Datos"
            descripcion="Cliente, canal, validez, descuento y seña."
          >
            <EditarPresupuesto
              presupuesto={p}
              clientes={clientes}
              canales={canales}
            />
          </Panel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 lg:sticky lg:top-5">
          <Panel titulo="Total">
            <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
              <dt className="text-ink-muted">Subtotal</dt>
              <dd className="tabular m-0 text-right">
                {formatARS(r.subtotal)}
              </dd>
              {r.descuento > 0 ? (
                <>
                  <dt className="text-ink-muted">
                    Descuento {formatPct(p.descuentoPct)}
                  </dt>
                  <dd className="tabular m-0 text-right">
                    −{formatARS(r.descuento)}
                  </dd>
                </>
              ) : null}
              <dt className="border-t border-line pt-2 font-semibold">Total</dt>
              <dd className="tabular m-0 border-t border-line pt-2 text-right text-lg font-semibold">
                {formatARS(r.total)}
              </dd>
              {r.sena > 0 ? (
                <>
                  <dt className="text-ink-muted">
                    Seña {formatPct(p.senaPct)}
                  </dt>
                  <dd className="tabular m-0 text-right">
                    {formatARS(r.sena)}
                  </dd>
                  <dt className="text-ink-muted">Saldo a la entrega</dt>
                  <dd className="tabular m-0 text-right">
                    {formatARS(r.saldo)}
                  </dd>
                </>
              ) : null}
            </dl>
            {r.lineas.length > r.sinCosto ? (
              <div className="mt-4 rounded-lg bg-surface-sunken px-4 py-3">
                <div className="text-xs text-ink-muted">
                  Te deja (solo lo ves vos)
                </div>
                <div className="tabular text-xl font-semibold">
                  {formatARS(r.ganancia)}
                </div>
                {r.sinCosto > 0 ? (
                  <div className="text-xs text-ink-subtle">
                    Sin contar{" "}
                    {r.sinCosto === 1
                      ? "1 ítem sin costo"
                      : `${r.sinCosto} ítems sin costo`}
                    .
                  </div>
                ) : null}
              </div>
            ) : null}
          </Panel>

          <Panel titulo="Mandarlo">
            <div className="flex flex-col gap-4">
              <div>
                <div className="mb-2 text-[13px] font-medium text-ink-muted">
                  Estado
                </div>
                <CambiarEstado id={p.id} estado={p.estado} />
              </div>
              {p.items.length > 0 ? (
                <div>
                  <div className="mb-2 text-[13px] font-medium text-ink-muted">
                    Por WhatsApp
                  </div>
                  <CompartirWhatsapp texto={whatsapp} />
                </div>
              ) : null}
              <div className="border-t border-line pt-3">
                <BorrarPresupuesto id={p.id} numero={p.numero} />
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
