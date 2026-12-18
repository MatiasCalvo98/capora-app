import { Comparador } from "@/components/app/comparador";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ColorInsumo } from "@/components/app/color-insumo";
import { Encabezado } from "@/components/app/encabezado";
import { CargandoPantalla } from "@/components/ui/esqueleto";
import { Panel, Vacio } from "@/components/ui/panel";
import { leerCatalogo } from "@/lib/datos/leer";
import { costoLinea } from "@/lib/costos";
import { formatARS, formatDuracion, formatMult, formatPct } from "@/lib/format";
import { precioDirecto, RECARGO_INSUMOS } from "@/lib/costos";
import { AgregarLinea, CantidadLinea, EditarProducto, PrecioCanal, QuitarLinea } from "../formularios";

export default function Page({ params }: PageProps<"/catalogo/[id]">) {
  return (
    <Suspense fallback={<CargandoPantalla />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/catalogo/[id]">["params"] }) {
  const { id } = await params;
  const catalogo = await leerCatalogo();
  const p = catalogo.productos.find((x) => x.producto.id === id);
  if (!p) notFound();
  const { producto, costo, receta } = p;
  const insumosPorId = new Map(catalogo.insumos.map((i) => [i.id, i]));
  const extras = receta.lineas.slice(p.lineas.length);

  return (
    <>
      <Link href="/catalogo" className="px-1 text-[13px] font-semibold text-ink-muted hover:text-ink">← Catálogo</Link>
      <Encabezado
        titulo={producto.nombre}
        acciones={<Link className="rounded-full bg-surface-sunken px-4 py-2 text-sm font-semibold" href={"/tienda?producto="+producto.id}>Ficha de tienda →</Link>}
        bajada={[
          producto.unidadesPorPlaca > 1 ? `Placa de ${producto.unidadesPorPlaca}` : "1 por placa",
          producto.minutosImpresion > 0 ? formatDuracion(producto.minutosImpresion) : null,
          p.impresora?.nombre,
        ]
          .filter(Boolean)
          .join(" · ")}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 xl:grid-cols-4">
        <Dato etiqueta="Costo por unidad" valor={formatARS(costo.porUnidad)} nota={producto.unidadesPorPlaca > 1 ? `Placa: ${formatARS(costo.totalPlaca)}` : undefined} />
        <Dato etiqueta="Impresión por unidad" valor={formatARS(costo.unidad.impresion)} nota={`Se multiplica · incluye ${formatPct(receta.reservaFallas)} de error`} />
        <Dato etiqueta="Insumos por unidad" valor={formatARS(costo.unidad.insumos)} nota={`Se cobran +${formatPct(RECARGO_INSUMOS)}`} />
        <Dato etiqueta={`Venta directa a ${formatMult(catalogo.taller.multObjetivo)}`} valor={formatARS(precioDirecto(costo.unidad, catalogo.taller.multObjetivo))} nota="Sin comisiones" />
      </div>

      {p.sinPrecio.length > 0 ? (
        <p className="m-0 rounded-lg bg-justo-bg px-4 py-3 text-sm text-justo-fg">
          {p.sinPrecio.join(", ")} no {p.sinPrecio.length === 1 ? "tiene" : "tienen"} precio: el costo está incompleto.
        </p>
      ) : null}

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-5">
          <Panel titulo="Receta por placa" descripcion="Con los precios de hoy. Cambiá una cantidad y salí del campo para guardarla.">
            {p.lineas.length === 0 ? (
              <div className="mb-4">
                <Vacio titulo="La receta está vacía">
                  {catalogo.insumos.length === 0 ? (
                    <>
                      Primero cargá tus filamentos en{" "}
                      <Link href="/insumos/nuevo" className="font-semibold text-ink underline underline-offset-[3px]">Insumos</Link>.
                    </>
                  ) : (
                    "Agregá el filamento con sus gramos, y los insumos y el packaging que lleva cada placa."
                  )}
                </Vacio>
              </div>
            ) : null}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-sm leading-5">
                <tbody>
                  {p.lineas.map((l, idx) => {
                    const insumo = insumosPorId.get(l.insumoId);
                    const linea = receta.lineas[idx];
                    return (
                      <tr key={l.id} className="border-b border-line">
                        <td className="py-2.5">
                          <span className="flex items-center gap-2.5">
                            {insumo ? <ColorInsumo insumo={insumo} /> : null}
                            <span>
                              <span className="block font-medium">{linea.nombre}{l.indiceFilamento ? ` · Filamento ${l.indiceFilamento}` : ""}</span>
                              <span className="tabular block text-xs text-ink-muted">
                                {insumo?.precioUnidad != null
                                  ? insumo.unidad === "g"
                                    ? `${formatARS(insumo.precioUnidad * 1000)}/kg`
                                    : `${formatARS(insumo.precioUnidad)}/${insumo.unidad}`
                                  : "Sin precio"}
                              </span>
                            </span>
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <CantidadLinea lineaId={l.id} cantidad={l.cantidad} unidad={insumo?.unidad ?? ""} />
                        </td>
                        <td className="tabular w-24 py-2.5 text-right">{formatARS(costoLinea(linea))}</td>
                        <td className="w-10 py-2.5 text-right">
                          <QuitarLinea lineaId={l.id} nombre={linea.nombre} />
                        </td>
                      </tr>
                    );
                  })}
                  {extras.map((l) => (
                    <tr key={l.concepto} className="border-b border-line text-ink-muted">
                      <td className="py-2.5">
                        <span className="block">{l.concepto === "impresora" ? `Impresora · ${l.nombre}` : l.nombre}</span>
                        {l.concepto !== "insumo" && <span className="tabular block text-xs">{formatARS(l.precioUnitario * 60)}/h</span>}
                      </td>
                      <td className="tabular py-2.5 pr-[34px] text-right">{l.concepto === "insumo" ? "Por placa" : formatDuracion(l.cantidad)}</td>
                      <td className="tabular py-2.5 text-right">{formatARS(costoLinea(l))}</td>
                      <td />
                    </tr>
                  ))}
                  <tr className="text-ink-muted">
                    <td className="py-2.5">Margen de error</td>
                    <td className="tabular py-2.5 pr-[34px] text-right">{formatPct(receta.reservaFallas)}</td>
                    <td className="tabular py-2.5 text-right">{formatARS(costo.reserva)}</td>
                    <td />
                  </tr>
                  <tr className="border-t border-line-strong font-semibold">
                    <td className="py-3">Total de la placa</td>
                    <td className="py-3 pr-[34px] text-right text-xs font-normal text-ink-muted">÷ {producto.unidadesPorPlaca}</td>
                    <td className="tabular py-3 text-right">{formatARS(costo.totalPlaca)}</td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </div>
            {catalogo.insumos.length > 0 ? (
              <div className="mt-5 rounded-lg border border-line px-4 py-4">
                <AgregarLinea productoId={producto.id} insumos={catalogo.insumos} />
              </div>
            ) : null}
          </Panel>

          {!p.sinPrecio.length && (p.impresora || !producto.minutosImpresion) &&
            <Comparador costo={costo.porUnidad} canales={catalogo.canales} precio={producto.precioDirecto ?? precioDirecto(costo.unidad,catalogo.taller.multObjetivo)} />}
          <Panel titulo="Datos del producto">
            <EditarProducto producto={producto} impresoras={catalogo.impresoras} reservaTaller={catalogo.taller.reservaFallas} />
          </Panel>
        </div>

        <Panel titulo="Precios por canal" descripcion={`Sugerido a ${formatMult(catalogo.taller.multObjetivo)} sobre el costo de impresión, con las comisiones de cada canal. Mínimo ${formatMult(catalogo.taller.multMinimo)}.`} className="flex-[1_1_320px]">
          {producto.precioDirecto != null && <p className="mb-3 text-sm text-ink-muted">Venta directa al cotizar · <b className="tabular text-ink">{formatARS(producto.precioDirecto)}</b></p>}
          {catalogo.canales.length === 0 ? (
            <Vacio titulo="Sin canales de venta">
              Cargalos en{" "}
              <Link href="/ajustes" className="font-semibold text-ink underline underline-offset-[3px]">Ajustes</Link> para ver el margen.
            </Vacio>
          ) : (
            p.canales.map((c) => (
              <PrecioCanal
                key={c.canal.id}
                productoId={producto.id}
                canal={c.canal}
                precio={c.precio}
                costoUnidad={costo.unidad}
                producto={producto}
                taller={catalogo.taller}
              />
            ))
          )}
        </Panel>
      </div>
    </>
  );
}

function Dato({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <div className="glass flex min-w-0 flex-col gap-1 rounded-lg px-4 py-4 sm:px-5">
      <span className="text-[13px] leading-[18px] text-ink-muted">{etiqueta}</span>
      <span className="tabular text-[22px] leading-[28px] font-medium tracking-[-0.03em] sm:text-[26px] sm:leading-8">{valor}</span>
      {nota ? <span className="text-xs text-ink-muted">{nota}</span> : null}
    </div>
  );
}
