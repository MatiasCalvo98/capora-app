"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ElegirMultiplicador } from "@/components/app/elegir-multiplicador";
import { SelectorModelo } from "@/components/app/selector-modelo";
import { buscarModelo, KWH_PROMEDIO } from "@/lib/impresoras";
import { Button } from "@/components/ui/button";
import { Campo, Selector } from "@/components/ui/campo";
import { Panel } from "@/components/ui/panel";
import { costoReceta, precioDirecto, precioSugerido, RECARGO_INSUMOS, type LineaReceta } from "@/lib/costos";
import type { CanalVenta, Impresora, Insumo, Taller } from "@/lib/datos/tipos";
import { formatARS, formatMult, formatPct } from "@/lib/format";
import { leerNumero, numParaCampo, pctParaCampo } from "@/lib/numeros";
import { guardarComoProducto } from "./acciones";
import { Importar3mf, type DatosImportados } from "./importar-3mf";

type Props = {
  taller: Pick<Taller, "precioKwh" | "reservaFallas" | "horaTrabajo" | "multObjetivo">;
  impresoras: Impresora[];
  filamentos: Insumo[];
  canales: CanalVenta[];
};

const n = (t: string) => leerNumero(t) ?? 0;

export function Calculadora({ taller, impresoras, filamentos, canales }: Props) {
  const conPrecio = filamentos.filter((f) => f.precioUnidad != null);
  const [impresoraId, setImpresoraId] = useState(impresoras[0]?.id ?? "otra");
  const [modelo, setModelo] = useState("Bambu Lab A1");
  const [consumo, setConsumo] = useState("95");
  const [vidaUtil, setVidaUtil] = useState("4320");
  const [repuestos, setRepuestos] = useState("");
  const [filamentoId, setFilamentoId] = useState(conPrecio[0]?.id ?? "otro");
  const [precioKg, setPrecioKg] = useState("");
  const [kwh, setKwh] = useState(numParaCampo(taller.precioKwh > 0 ? taller.precioKwh : KWH_PROMEDIO));
  const [error, setError] = useState(pctParaCampo(taller.reservaFallas));
  const [horas, setHoras] = useState("");
  const [minutos, setMinutos] = useState("");
  const [gramos, setGramos] = useState("");
  const [trabajo, setTrabajo] = useState("");
  const [extra, setExtra] = useState("");
  const [mult, setMult] = useState(Math.round(taller.multObjetivo * 10) / 10);

  const [nombreSugerido, setNombreSugerido] = useState("");

  /** Datos que llegan del .3mf: tiempo, gramos, impresora y nombre. */
  const importar = (d: DatosImportados) => {
    setNombreSugerido(d.nombre);
    setHoras(d.minutos == null ? "" : String(Math.floor(d.minutos / 60)));
    setMinutos(d.minutos == null ? "" : String(d.minutos % 60));
    setGramos(d.gramos == null ? "" : numParaCampo(d.gramos));
    if (!d.impresora) return;
    const propia = impresoras.find((i) => i.modelo === d.impresora);
    if (propia) {
      setImpresoraId(propia.id);
      return;
    }
    const conocida = buscarModelo(d.impresora);
    if (conocida && impresoraId === "otra") {
      setModelo(d.impresora);
      setConsumo(String(conocida.watts));
    }
  };

  const impresora = impresoras.find((i) => i.id === impresoraId) ?? null;
  const filamento = conPrecio.find((f) => f.id === filamentoId) ?? null;

  // El cálculo es liviano: se rehace en cada render (React Compiler memoiza lo que haga falta).
  const r = (() => {
    const minutosTotales = n(horas) * 60 + n(minutos);
    const watts = impresora ? impresora.consumoWatts : n(consumo);
    const desgasteHora = impresora ? impresora.amortizacionHora : n(vidaUtil) > 0 ? n(repuestos) / n(vidaUtil) : 0;
    const precioGramo = filamento ? (filamento.precioUnidad ?? 0) : n(precioKg) / 1000;
    const lineas: LineaReceta[] = [
      { concepto: "filamento", nombre: "Material", cantidad: n(gramos), precioUnitario: precioGramo },
      { concepto: "impresora", nombre: "Luz", cantidad: minutosTotales, precioUnitario: ((watts / 1000) * n(kwh)) / 60 },
      { concepto: "impresora", nombre: "Desgaste", cantidad: minutosTotales, precioUnitario: desgasteHora / 60 },
      { concepto: "tiempo", nombre: "Tu trabajo", cantidad: n(trabajo), precioUnitario: taller.horaTrabajo / 60 },
      { concepto: "insumo", nombre: "Insumos", cantidad: 1, precioUnitario: n(extra) },
    ];
    const costo = costoReceta({ lineas, unidadesPorPlaca: 1, reservaFallas: n(error) / 100 });
    const directo = precioDirecto(costo.unidad, mult);
    const porCanal = canales
      .filter((c) => c.comisionPct > 0 || c.cargoFijo > 0 || c.iibbPct > 0)
      .map((c) => {
        try {
          return { canal: c, precio: precioSugerido(costo.unidad, c, mult) };
        } catch {
          return { canal: c, precio: null };
        }
      });
    return { minutosTotales, lineas, costo, directo, porCanal };
  })();

  const [material, luz, desgaste, mano] = r.lineas.map((l) => l.cantidad * l.precioUnitario);
  const vacio = r.costo.totalPlaca === 0;
  const puedeGuardar = Boolean(impresora && filamento && n(gramos) > 0 && r.minutosTotales > 0);
  const precios = canales.map((c) => {
    const sinComision = c.comisionPct === 0 && c.cargoFijo === 0 && c.iibbPct === 0;
    return { canalId: c.id, precio: sinComision ? Math.ceil(r.directo / 100) * 100 : (r.porCanal.find((x) => x.canal.id === c.id)?.precio ?? 0) };
  });
  const [resultado, guardar, guardando] = useActionState(
    guardarComoProducto.bind(null, {
      nombre: "",
      impresoraId: impresora?.id ?? "",
      filamentoId: filamento?.id ?? "",
      gramos: n(gramos),
      minutosImpresion: r.minutosTotales,
      minutosTrabajo: n(trabajo),
      precios,
    }),
    null,
  );

  return (
    <div className="flex flex-wrap items-start gap-5">
      <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-5">
        <Panel titulo="Desde el laminador" descripcion="Con el .3mf de Bambu Studio u OrcaSlicer se completan solos el tiempo, los gramos y la impresora.">
          <Importar3mf onImportar={importar} />
        </Panel>

        <Panel titulo="Impresora y luz">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
            <Selector etiqueta="Impresora" name="impresora" value={impresoraId} onChange={(e) => setImpresoraId(e.target.value)}>
              {impresoras.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.nombre}
                </option>
              ))}
              <option value="otra">Otra (a mano)</option>
            </Selector>
            {impresora ? (
              <div className="flex flex-col justify-center gap-0.5 text-[13px] text-ink-muted">
                <span>
                  Consumo <b className="tabular font-semibold text-ink">{impresora.consumoWatts} W</b>
                </span>
                <span>
                  Desgaste <b className="tabular font-semibold text-ink">{formatARS(impresora.amortizacionHora)}/h</b>
                </span>
              </div>
            ) : (
              <>
                <SelectorModelo
                  valor={modelo}
                  onCambio={(nombre, watts) => {
                    setModelo(nombre);
                    if (watts != null) setConsumo(String(watts));
                  }}
                />
                <Campo etiqueta="Consumo" name="consumo" numerico sufijo="W" value={consumo} onChange={(e) => setConsumo(e.target.value)} ayuda="Promedio imprimiendo." />
                <Campo etiqueta="Vida útil" name="vida" numerico sufijo="h" value={vidaUtil} onChange={(e) => setVidaUtil(e.target.value)} />
                <Campo etiqueta="Costo de repuestos" name="repuestos" numerico prefijo="$" value={repuestos} onChange={(e) => setRepuestos(e.target.value)} />
              </>
            )}
            <Campo
              etiqueta="Precio de la luz"
              name="kwh"
              numerico
              prefijo="$"
              sufijo="/kWh"
              value={kwh}
              onChange={(e) => setKwh(e.target.value)}
              ayuda={`Aproximado: ${formatARS(KWH_PROMEDIO)} el kWh, como promedio.`}
            />
            <Campo etiqueta="Margen de error" name="error" numerico sufijo="%" value={error} onChange={(e) => setError(e.target.value)} ayuda="Por fallas de impresión." />
          </div>
        </Panel>

        <Panel titulo="Pieza">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
            <Selector etiqueta="Filamento" name="filamento" value={filamentoId} onChange={(e) => setFilamentoId(e.target.value)}>
              {conPrecio.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nombre} · {formatARS((f.precioUnidad ?? 0) * 1000)}/kg
                </option>
              ))}
              <option value="otro">Otro (a mano)</option>
            </Selector>
            {filamento ? null : (
              <Campo etiqueta="Precio del filamento" name="precio_kg" numerico prefijo="$" sufijo="/kg" value={precioKg} onChange={(e) => setPrecioKg(e.target.value)} />
            )}
            <Campo etiqueta="Gramos" name="gramos" numerico sufijo="g" value={gramos} onChange={(e) => setGramos(e.target.value)} />
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[13px] font-medium text-ink-muted">Tiempo de impresión</span>
              <div className="grid grid-cols-2 gap-2">
                <Campo etiqueta="Horas" name="horas" numerico sufijo="h" value={horas} onChange={(e) => setHoras(e.target.value)} className="[&>label]:sr-only" />
                <Campo etiqueta="Minutos" name="minutos" numerico sufijo="min" value={minutos} onChange={(e) => setMinutos(e.target.value)} className="[&>label]:sr-only" />
              </div>
            </div>
            <Campo
              etiqueta="Tu trabajo"
              name="trabajo"
              numerico
              sufijo="min"
              value={trabajo}
              onChange={(e) => setTrabajo(e.target.value)}
              ayuda={taller.horaTrabajo > 0 ? `A ${formatARS(taller.horaTrabajo)}/h` : "Cargá tu hora en Ajustes."}
            />
            <Campo etiqueta="Insumos extra" name="extra" numerico prefijo="$" value={extra} onChange={(e) => setExtra(e.target.value)} ayuda={`Imanes, cajas… se cobran +${formatPct(RECARGO_INSUMOS)}.`} />
          </div>
        </Panel>

        <Panel titulo="Multiplicador" descripcion="Cuántas veces cobrás el costo de impresión. Elegí según a quién le vendés, o poné el tuyo.">
          <ElegirMultiplicador valor={mult} onCambio={setMult} etiqueta="Elegí uno" />
        </Panel>
      </div>

      <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-5 lg:sticky lg:top-5">
        <Panel titulo="Resultado">
          <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            {(
              [
                ["Material", material],
                ["Luz", luz],
                ["Desgaste de la máquina", desgaste],
                ...(mano > 0 ? [["Tu trabajo", mano] as const] : []),
                ["Margen de error", r.costo.reserva],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-ink-muted">{k}</dt>
                <dd className="tabular m-0 text-right">{formatARS(v)}</dd>
              </div>
            ))}
            <dt className="border-t border-line pt-2 font-semibold">Costo de impresión</dt>
            <dd className="tabular m-0 border-t border-line pt-2 text-right font-semibold">{formatARS(r.costo.impresion)}</dd>
            {r.costo.insumos > 0 ? (
              <>
                <dt className="text-ink-muted">Insumos (+{formatPct(RECARGO_INSUMOS)})</dt>
                <dd className="tabular m-0 text-right">{formatARS(r.costo.insumos * (1 + RECARGO_INSUMOS))}</dd>
              </>
            ) : null}
          </dl>

          <div className="mt-5 rounded-lg bg-action px-5 py-4 text-on-action">
            <div className="text-xs font-semibold tracking-[0.04em] uppercase opacity-70">Total a cobrar · {formatMult(mult)}</div>
            <div className="tabular text-[32px] leading-10 font-semibold tracking-[-0.03em]">{vacio ? "—" : formatARS(r.directo)}</div>
            <div className="text-xs opacity-70">Venta directa, sin comisiones</div>
          </div>

          {vacio ? null : (
            <Link
              href={`/presupuestos/nuevo?${new URLSearchParams({
                descripcion: nombreSugerido || "Pieza impresa en 3D",
                precio: String(Math.ceil(r.directo / 100) * 100),
                impresion: String(Math.round(r.costo.unidad.impresion * 100) / 100),
                insumos: String(Math.round(r.costo.unidad.insumos * 100) / 100),
              })}`}
              className="mt-3 inline-flex text-[13px] font-semibold text-ink underline underline-offset-[3px]"
            >
              Hacer un presupuesto con este precio →
            </Link>
          )}

          {r.porCanal.length > 0 ? (
            <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
              {r.porCanal.map(({ canal, precio }) => (
                <li key={canal.id} className="flex items-baseline justify-between gap-3 rounded-lg border border-line-strong px-4 py-3">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{canal.nombre}</span>
                    <span className="block text-xs text-ink-muted">Para que te quede lo mismo, con sus comisiones</span>
                  </span>
                  <span className="tabular text-lg font-semibold">{vacio || precio == null ? "—" : formatARS(precio)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 mb-0 text-xs text-ink-muted">
              Cargá tus canales en{" "}
              <Link href="/ajustes" className="font-semibold text-ink underline underline-offset-[3px]">Ajustes</Link> para ver el precio en Mercado Libre y otros.
            </p>
          )}
        </Panel>

        <Panel titulo="Guardar como producto">
          {puedeGuardar ? (
            <form action={guardar} className="flex flex-col gap-3">
              <Campo key={nombreSugerido} etiqueta="Nombre del producto" name="nombre" defaultValue={nombreSugerido} placeholder="Llavero con nombre" />
              <Button type="submit" variant="secondary" size="sm" disabled={guardando} className="self-start">
                {guardando ? "Guardando…" : "Guardar en el catálogo"}
              </Button>
              {n(extra) > 0 ? <p className="m-0 text-xs text-ink-subtle">Los insumos extra no pasan a la receta: agregalos en la ficha del producto.</p> : null}
              {resultado && !resultado.ok ? <p role="status" className="m-0 text-[13px] text-norinde-fg">{resultado.mensaje}</p> : null}
            </form>
          ) : (
            <p className="m-0 text-[13px] leading-5 text-ink-muted">
              Para guardarlo, elegí una impresora de{" "}
              <Link href="/ajustes" className="font-semibold text-ink underline underline-offset-[3px]">Ajustes</Link> y un filamento de{" "}
              <Link href="/insumos" className="font-semibold text-ink underline underline-offset-[3px]">Insumos</Link>, y completá gramos y tiempo.
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}
