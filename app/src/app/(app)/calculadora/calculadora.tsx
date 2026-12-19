"use client";

import { Comparador } from "@/components/app/comparador";
import { agrupar } from "@/lib/inventario";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Desgaste } from "@/components/app/desgaste";
import { DESGASTE_INICIAL, leerDesgaste } from "@/lib/desgaste";
import { medir } from "@/app/(publico)/metricas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Resultado } from "@/lib/acciones";
import { terminarBorrador } from "@/lib/borrador-publico";
import { ElegirMultiplicador } from "@/components/app/elegir-multiplicador";
import { SelectorModelo } from "@/components/app/selector-modelo";
import { buscarModelo, KWH_PROMEDIO } from "@/lib/impresoras";
import { Button, buttonVariants } from "@/components/ui/button";
import { Campo, Selector } from "@/components/ui/campo";
import { Panel } from "@/components/ui/panel";
import { cotizar, type Material, type TallerCotizacion } from "@/lib/cotizacion";
import { VENTA_DIRECTA } from "@/lib/presupuesto";
import { cn } from "@/lib/utils";
import { Materiales, nuevaFila, type Fila } from "./materiales";
import { Volumen } from "./volumen";
import { costoLinea, esDirecto, gananciaPorHora, RECARGO_INSUMOS } from "@/lib/costos";
import type { CanalVenta, Impresora, Insumo } from "@/lib/datos/tipos";
import { formatARS, formatMult, formatPct } from "@/lib/format";
import { leerNumero, numParaCampo, pctParaCampo } from "@/lib/numeros";
import { guardarComoProducto, guardarDesgaste } from "./acciones";
import { Importar3mf, type DatosImportados } from "./importar-3mf";

import type { Entrada } from "@/lib/primera-cotizacion";

type Props = {
  inicial?: Entrada;
  taller: TallerCotizacion;
  impresoras: Impresora[];
  insumos: Insumo[];
  canales: CanalVenta[];
};

const n = (t: string) => leerNumero(t) ?? 0;

export function Calculadora({ taller, impresoras, insumos, canales, inicial }: Props) {
  const [impresoraId, setImpresoraId] = useState(impresoras.find(i => inicial && i.modelo === inicial.modelo)?.id ?? impresoras[0]?.id ?? "otra");
  const [modelo, setModelo] = useState("Bambu Lab A1");
  const [consumo, setConsumo] = useState("95");
  const [tarifas, setTarifas] = useState<Record<string, string>>(() =>
    inicial ? { [impresoraId]: inicial.desgaste } : {});
  const [guardandoTarifa, actualizarTarifa] = useTransition();
  const [aviso, setAviso] = useState<{ id: string; resultado: Resultado } | null>(null);
  const [kwh, setKwh] = useState(inicial?.kwh ?? numParaCampo(taller.precioKwh > 0 ? taller.precioKwh : KWH_PROMEDIO));
  const [error, setError] = useState(inicial?.reserva ?? pctParaCampo(taller.reservaFallas));
  const [horas, setHoras] = useState(inicial?.horas ?? "");
  const [minutos, setMinutos] = useState(inicial?.minutos ?? "");
  const [trabajo, setTrabajo] = useState(inicial?.trabajo ?? "");
  const [extra, setExtra] = useState(inicial?.extra ?? "");
  const [mult, setMult] = useState(taller.multObjetivo);

  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [unidades, setUnidades] = useState(inicial?.unidades ?? "1");
  const [canalId, setCanalId] = useState("");
  const [importacion, setImportacion] = useState<DatosImportados | null>(null);
  const [confirmada, setConfirmada] = useState(false);
  const siguiente = useRef(inicial?.materiales.length ?? 1);
  const [filas, setFilas] = useState<Fila[]>(() => inicial?.materiales.map((f, id) => {
    const bobinas = insumos.filter(i => i.tipo === "filamento" && i.unidad === "g" && i.precioUnidad != null);
    const unica = inicial.materiales.length === 1 && bobinas.length === 1 && Math.abs(bobinas[0].precioUnidad! * 1000 - n(f.kilo)) < 0.005 ? bobinas[0] : null;
    return { ...nuevaFila(id, true), indice: f.indice, cantidad: f.gramos, precioKg: f.kilo, insumoId: unica?.id ?? "manual" };
  }) ?? [{ ...nuevaFila(0, true), insumoId: insumos.some((i) => i.tipo === "filamento") ? "" : "manual" }]);

  const importar = (d: DatosImportados, mismoArchivo: boolean) => {
    if (!mismoArchivo) setNombre(d.nombre.slice(0, 200));
    setImportacion(d);
    setConfirmada(false);
    setUnidades(d.placas > 1 ? "" : "1");
    setHoras(d.minutos == null ? "" : String(Math.floor(d.minutos / 60)));
    setMinutos(d.minutos == null ? "" : String(d.minutos % 60));
    const materiales = d.filamentos.map((f) => {
      const fila = nuevaFila(siguiente.current++, true, f);
      const anterior = mismoArchivo && filas.find((l) => l.origen?.indice === f.indice);
      return anterior ? { ...fila, insumoId: anterior.insumoId, precioKg: anterior.precioKg } : fila;
    });
    if (!materiales.length) materiales.push({ ...nuevaFila(siguiente.current++, true), cantidad: numParaCampo(d.gramos) });
    setFilas([...materiales, ...filas.filter((f) => !f.filamento)]);
    if (mismoArchivo || !d.impresora) return;
    const propia = impresoras.find((i) => i.modelo === d.impresora);
    setImpresoraId(propia?.id ?? "otra");
    if (!propia) {
      const conocida = buscarModelo(d.impresora);
      setModelo(d.impresora);
      setConsumo(conocida ? String(conocida.watts) : "");
    }
  };

  const impresora = impresoras.find((i) => i.id === impresoraId);
  const clave = impresora?.id ?? "manual:" + modelo;
  const desgaste = tarifas[clave] ?? numParaCampo(impresora?.amortizacionHora ?? DESGASTE_INICIAL);
  const tarifa = leerDesgaste(desgaste);
  const modificado = impresora && tarifa !== impresora.amortizacionHora;
  const maquina = { nombre: impresora?.nombre ?? modelo, consumoWatts: impresora?.consumoWatts ?? n(consumo), amortizacionHora: tarifa ?? 0 };
  function cambiarTarifa(valor: string) {
    setTarifas(prev => ({ ...prev, [clave]: valor }));
    setAviso(null);
  }
  const mapa = new Map<string, Material>(insumos.map((i) => [i.id, i]));
  const lineas = filas.map((f) => {
    const manual = f.insumoId === "manual";
    const insumoId = manual ? `manual-${f.id}` : f.insumoId;
    if (manual) mapa.set(insumoId, { tipo: "filamento", nombre: "Filamento manual", precioUnidad: n(f.precioKg) > 0 ? n(f.precioKg) / 1000 : null });
    return { insumoId, cantidad: n(f.cantidad), indice: f.origen && Number.isInteger(f.origen.indice) && f.origen.indice > 0 ? f.origen.indice : f.indice ?? null };
  });
  const unidadesPorPlaca = n(unidades);
  const minutosImpresion = Math.round(n(horas) * 60 + n(minutos));
  const datos = {
    minutosImpresion, minutosTrabajo: Math.round(n(trabajo)), unidadesPorPlaca,
    reservaFallas: n(error) / 100, precioKwh: n(kwh), extraPlaca: n(extra),
  };
  const parcial = importacion && (importacion.faltan > 0 || !importacion.placas || importacion.inconsistente);
  const invalido = (texto: string) => (leerNumero(texto || "0") ?? -1) < 0;
  const masDeDosDecimales = (valor: number) => Math.abs(valor * 100 - Math.round(valor * 100)) > 1e-6;
  const problema =
    !Number.isSafeInteger(unidadesPorPlaca) || unidadesPorPlaca < 1 || unidadesPorPlaca >= 1e9 ? "Indicá cuántas unidades completas obtenés." :
    [horas, minutos, trabajo, kwh, extra, error].some(invalido) || !kwh || !error || n(error) > 100 ||
    tarifa == null || (!impresora && (invalido(consumo) || !consumo)) ?
      "Revisá los tiempos, la luz, el desgaste y la reserva de 0 a 100%." :
    [n(error), n(extra), n(kwh)].some(masDeDosDecimales) ? "Usá hasta dos decimales para los importes y el porcentaje." :
    minutosImpresion <= 0 ? "Completá el tiempo de impresión." :
    lineas.some((l) => l.cantidad <= 0 || l.cantidad >= 1e9 || Math.abs(l.cantidad * 1000 - Math.round(l.cantidad * 1000)) > 1e-6) ?
      "Completá las cantidades positivas con hasta tres decimales." :
    lineas.some((l) => mapa.get(l.insumoId)?.precioUnidad == null) ? "Asigná cada material y completá los precios que faltan." :
    parcial && !confirmada ? "Confirmá los datos que completaste a mano." :
    !Number.isFinite(mult) || mult <= 0 || mult > 1000 ? "Revisá el multiplicador." : null;
  const r = problema ? null : cotizar(datos, lineas, mapa, maquina, taller, canales, mult);
  const canal = canales.find((c) => c.id === canalId) ?? VENTA_DIRECTA;
  const seleccionado = r?.precios.find((p) => p.canal.id === canalId);
  const precio = canalId ? seleccionado?.precio : r?.directo;
  const puedeGuardar = r && r.directo > 0 && impresora && filas.every((f) => f.insumoId !== "manual");
  const calculada = Boolean(r && r.directo > 0);
  useEffect(() => {
    if (calculada) medir("calculadora");
  }, [calculada]);
  const router = useRouter();
  const [resultado, guardar, guardando] = useActionState(async (_: Resultado, form: FormData) => {
    const respuesta = await guardarComoProducto({
      ...datos, impresoraId, lineas, mult, costo: r?.costo.unidad,
      precios: r?.precios.map((p) => ({ canalId: p.canal.id, precio: p.precio })),
    }, form);
    if (!respuesta || !("productoId" in respuesta)) return respuesta;
    if (inicial) terminarBorrador(inicial);
    router.push(`/catalogo/${respuesta.productoId}`);
    return null;
  }, null);
  const conjunto = (importacion?.placas ?? 0) > 1;

  return (
    <div className="flex flex-wrap items-start gap-5">
      <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-5">
        <Panel titulo="Desde el laminador" descripcion="Para importar tiempo y gramos, exportá la placa laminada desde Bambu Studio (.gcode.3mf) u OrcaSlicer (.3mf).">
          <Importar3mf taller onImportar={importar} />
        </Panel>

        <Panel titulo="Impresora, desgaste y luz">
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
            <Campo etiqueta="Reserva por fallas" name="error" numerico sufijo="%" value={error} onChange={(e) => setError(e.target.value)} />
          </div>
          <div id="tarifa-impresora" className="scroll-mt-24">
            <Desgaste key={clave} valor={desgaste} cambiar={cambiarTarifa} minutos={minutosImpresion} bloqueado={guardandoTarifa}/>
            {impresora && modificado && <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="w-full text-[13px] text-ink-muted">El cambio vale para esta cotización. Guardarlo en {impresora.nombre} actualiza también los costos del catálogo que usan esa impresora.</p>
              <Button type="button" size="sm" disabled={guardandoTarifa || tarifa == null} onClick={() => actualizarTarifa(async () => {
                const resultado = await guardarDesgaste(impresora.id, impresora.amortizacionHora, desgaste);
                setAviso({ id: clave, resultado });
              })}>{guardandoTarifa ? "Guardando…" : "Guardar en la impresora"}</Button>
              <Button type="button" size="sm" variant="ghost" disabled={guardandoTarifa}
                onClick={() => cambiarTarifa(numParaCampo(impresora.amortizacionHora))}>Descartar</Button>
            </div>}
            {aviso?.id === clave && aviso.resultado && <p role="status" className="mt-2 text-sm text-ink-muted">{aviso.resultado.mensaje}</p>}
          </div>
        </Panel>

        <Materiales filas={filas} cambiar={setFilas} insumos={insumos}
          agregar={(esFilamento) => setFilas([...filas, nuevaFila(siguiente.current++, esFilamento)])} />

        <Panel titulo={conjunto ? "Rendimiento del conjunto" : "Pieza"} descripcion="Cuatro copias son 4 unidades. Si las cuatro partes forman una sola pieza, indicá 1.">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
            <Campo etiqueta="Nombre del producto" name="producto" value={nombre} maxLength={200} onChange={(e) => setNombre(e.target.value)} placeholder="Soporte" />
            <Campo etiqueta={conjunto ? "Unidades del conjunto" : "Unidades por placa"} name="unidades" numerico value={unidades} onChange={(e) => setUnidades(e.target.value)} />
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
            <Campo etiqueta={conjunto ? "Extras del conjunto" : "Extras por placa"} name="extra" numerico prefijo="$" value={extra} onChange={(e) => setExtra(e.target.value)} ayuda={`Imanes, cajas… se cobran +${formatPct(RECARGO_INSUMOS)}.`} />
          </div>
          {parcial && <label className="mt-4 flex items-center gap-2 text-sm text-justo-fg">
            <input type="checkbox" checked={confirmada} onChange={(e) => setConfirmada(e.target.checked)} />
            Revisé y completé los consumos y el tiempo de todas las placas elegidas.
          </label>}
        </Panel>

        <Panel titulo="Multiplicador" descripcion="Cuántas veces cobrás el costo de impresión. Elegí según a quién le vendés, o poné el tuyo.">
          <ElegirMultiplicador valor={mult} onCambio={setMult} etiqueta="Elegí uno" />
        </Panel>
      </div>

      <div className="flex min-w-0 flex-[1_1_356px] flex-col gap-5 lg:sticky lg:top-5">
        <Panel titulo="Resultado">
          {!r ? (
            <p className="text-sm leading-5 text-ink-muted" role="status">{problema}</p>
          ) : (
            <>
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-sm">
                {([
                  ["Filamentos", r.receta.lineas.filter((l) => l.concepto === "filamento").reduce((s, l) => s + costoLinea(l), 0)],
                  ["Luz", maquina.consumoWatts / 1000 * datos.precioKwh * minutosImpresion / 60],
                  ["Desgaste", maquina.amortizacionHora * minutosImpresion / 60],
                  ["Tu trabajo", datos.minutosTrabajo * taller.horaTrabajo / 60],
                  ["Reserva por fallas", r.costo.reserva],
                  ["Insumos y packaging", r.costo.insumos],
                ] as const).map(([k, valor]) => (
                  <div className="contents" key={k}>
                    <dt className="text-ink-muted">{k}</dt>
                    <dd className="tabular text-right">{formatARS(valor)}</dd>
                  </div>
                ))}
                <dt className="border-t border-line pt-3">Costo {conjunto ? "del conjunto" : "de la placa"}</dt>
                <dd className="tabular border-t border-line pt-3 text-right">{formatARS(r.costo.totalPlaca)}</dd>
                <dt className="font-semibold">Costo por unidad</dt>
                <dd className="tabular text-right font-semibold">{formatARS(r.costo.porUnidad)}</dd>
              </dl>
              <div className="mt-5 flex flex-col gap-2" role="group" aria-label="Canal para presupuestar">
                {[{ id: "", nombre: "Venta directa", valor: r.directo }, ...r.precios.filter((p) => !esDirecto(p.canal)).map((p) =>
                  ({ id: p.canal.id, nombre: p.canal.nombre, valor: p.precio }))].map((c) => (
                  <button key={c.id} type="button" aria-pressed={c.id === canalId} disabled={c.valor == null} onClick={() => setCanalId(c.id)}
                    className={cn("flex flex-wrap items-center justify-between gap-1 rounded-lg border px-4 py-3 text-left text-sm",
                      canalId === c.id ? "border-transparent bg-action text-on-action" : "border-line-strong", c.valor == null && "text-justo-fg")}>
                    <span>{c.nombre}</span>
                    <span className="tabular text-lg font-semibold">{c.valor == null ? "Revisá las comisiones" : formatARS(c.valor)}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-muted">Precios por unidad a {formatMult(mult)} · elegí un canal para presupuestar.</p>
              {precio != null && precio > 0 && (
                <div className="mt-4 flex flex-col gap-2">
                  <p className="tabular text-sm font-semibold">{unidadesPorPlaca} × {formatARS(precio)} · {formatARS(precio * unidadesPorPlaca)}</p>
                  <p className="text-[13px] text-ink-muted">
                    Ganancia por pieza <b className="tabular">{formatARS(seleccionado?.ganancia ?? precio - r.costo.porUnidad)}</b>
                    {" · "}<b className="tabular">{formatARS(seleccionado?.porHora ?? gananciaPorHora(precio - r.costo.porUnidad, unidadesPorPlaca, minutosImpresion))}/h</b>
                  </p>
                  <Link prefetch={false} href={`/presupuestos/nuevo?${new URLSearchParams({
                    descripcion: nombre.trim() || "Pieza impresa en 3D", cantidad: String(unidadesPorPlaca), canal: canalId,
                    materiales: agrupar(lineas.filter(l => !l.insumoId.startsWith("manual-"))
                      .map(l => ({ insumo:l.insumoId, cantidad:l.cantidad }))).map(m => m.insumo+"="+m.cantidad).join(";"),
                    reserva: String(r.costo.reserva/unidadesPorPlaca), mult: String(mult), impresion: String(r.costo.unidad.impresion), insumos: String(r.costo.unidad.insumos),
                  })}`} className={buttonVariants({ variant: "primary", size: "sm" })}>Hacer presupuesto</Link>
                </div>
              )}
            </>
          )}
        </Panel>
        {r && !r.sinPrecio.length && <Comparador costo={r.costo.porUnidad} canales={canales} precio={precio ?? r.directo} />}
        <Panel titulo="Guardar como producto">
          {puedeGuardar && modificado ? (
            <p className="text-sm text-ink-muted">Para que el costo coincida al reabrir el producto, <a className="underline" href="#tarifa-impresora">guardá o descartá el cambio de desgaste</a>.</p>
          ) : puedeGuardar ? (
            <form action={guardar} className="flex flex-col items-start gap-3">
              <input type="hidden" name="nombre" value={nombre} />
              <p className="break-words text-[13px] text-ink-muted">{nombre.trim() || "Escribí el nombre en los datos de la pieza."}</p>
              <Button type="submit" size="sm" disabled={guardando || !nombre.trim()}>{guardando ? "Guardando…" : "Guardar en el catálogo"}</Button>
              {resultado && !resultado.ok && <p role="alert" className="text-[13px] text-norinde-fg">{resultado.mensaje}</p>}
            </form>
          ) : (
            <p className="text-[13px] leading-5 text-ink-muted">
              Completá la receta con una impresora de <Link className="underline" href="/ajustes">Ajustes</Link> y materiales de <Link className="underline" href="/insumos">Insumos</Link> para actualizar sus costos al reabrir.
            </p>
          )}
        </Panel>
        {r && precio != null && precio > 0 && <Volumen costo={r.costo} unidades={unidadesPorPlaca} canal={canal} precio={precio} objetivo={taller.multObjetivo} />}
      </div>
    </div>
  );
}
