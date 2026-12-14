"use client";

import { useRef, useState } from "react";
import { FileUp, TriangleAlert } from "lucide-react";
import { abrir3mf, Error3mf, sumarPlacas, type PlacaProyecto, type Proyecto3mf } from "@/lib/tresmf";
import { formatDuracion } from "@/lib/format";
import { cn } from "@/lib/utils";

export type DatosImportados = {
  nombre: string;
  impresora: string | null;
  /** null si el archivo no trae el dato (proyecto sin laminar). */
  minutos: number | null;
  gramos: number | null;
};

const TODAS = 0;
const gramos = (g: number) => `${g.toLocaleString("es-AR", { maximumFractionDigits: 1 })} g`;

/** Carga un .3mf de Bambu Studio / OrcaSlicer y pasa tiempo, gramos, impresora y nombre a la calculadora. */
export function Importar3mf({ onImportar }: { onImportar: (d: DatosImportados) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [proyecto, setProyecto] = useState<Proyecto3mf | null>(null);
  const [placa, setPlaca] = useState(TODAS);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [encima, setEncima] = useState(false);

  const aplicar = (p: Proyecto3mf, indice: number) => {
    setPlaca(indice);
    const elegidas = indice === TODAS ? p.placas : p.placas.filter((x) => x.indice === indice);
    const total = sumarPlacas(elegidas);
    const completo = elegidas.length > 0 && total.faltan === 0;
    onImportar({
      nombre: p.nombre,
      impresora: p.impresora,
      minutos: completo ? Math.round(total.segundos / 60) : null,
      gramos: completo ? total.gramos : null,
    });
  };

  const abrir = async (archivo: File | undefined) => {
    if (!archivo) return;
    setError(null);
    if (!/\.3mf$/i.test(archivo.name)) {
      setError("Elegí un archivo .3mf de Bambu Studio u OrcaSlicer.");
      return;
    }
    setCargando(true);
    try {
      const p = await abrir3mf(archivo);
      setProyecto(p);
      aplicar(p, TODAS);
    } catch (e) {
      setProyecto(null);
      setError(e instanceof Error3mf ? e.message : "No se pudo leer el archivo.");
    } finally {
      setCargando(false);
      if (entrada.current) entrada.current.value = "";
    }
  };

  const elegidas = proyecto ? (placa === TODAS ? proyecto.placas : proyecto.placas.filter((x) => x.indice === placa)) : [];
  const total = sumarPlacas(elegidas);

  return (
    <div className="flex flex-col gap-4">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setEncima(true);
        }}
        onDragLeave={() => setEncima(false)}
        onDrop={(e) => {
          e.preventDefault();
          setEncima(false);
          void abrir(e.dataTransfer.files[0]);
        }}
        className={cn(
          "flex cursor-pointer items-center gap-3.5 rounded-lg border border-dashed px-4 py-3.5 transition-colors",
          encima ? "border-focus bg-surface-sunken" : "border-line-strong hover:border-ink-subtle",
        )}
      >
        <FileUp aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{cargando ? "Leyendo…" : proyecto ? "Cargar otro archivo" : "Cargá el .3mf del laminador"}</span>
          <span className="block text-xs text-ink-muted">Arrastralo acá o tocá para elegirlo. Se lee en tu navegador: no se sube a ningún lado.</span>
        </span>
        <input ref={entrada} type="file" accept=".3mf" className="sr-only" onChange={(e) => void abrir(e.target.files?.[0])} />
      </label>

      {error ? (
        <p role="alert" className="m-0 text-[13px] text-norinde-fg">
          {error}
        </p>
      ) : null}

      {proyecto ? (
        <div className="flex flex-col gap-3.5">
          <div>
            <div className="text-[15px] font-semibold">{proyecto.nombre}</div>
            <div className="text-xs text-ink-muted">
              {[
                proyecto.impresora,
                proyecto.alturaCapa ? `capa ${proyecto.alturaCapa.toLocaleString("es-AR")} mm` : null,
                proyecto.relleno ? `relleno ${proyecto.relleno}` : null,
                proyecto.soportes ? "con soportes" : null,
                proyecto.disenador ? `diseño de ${proyecto.disenador}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>

          {proyecto.placas.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Placas">
              <BotonPlaca activo={placa === TODAS} onClick={() => aplicar(proyecto, TODAS)} titulo={`Todas (${proyecto.placas.length})`} placas={proyecto.placas} />
              {proyecto.placas.map((p) => (
                <BotonPlaca key={p.indice} activo={placa === p.indice} onClick={() => aplicar(proyecto, p.indice)} titulo={p.nombre} placas={[p]} />
              ))}
            </div>
          ) : null}

          {total.faltan === 0 && elegidas.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <span>
                <span className="text-ink-muted">Tiempo </span>
                <b className="tabular font-semibold">{formatDuracion(Math.round(total.segundos / 60))}</b>
              </span>
              <span>
                <span className="text-ink-muted">Filamento </span>
                <b className="tabular font-semibold">{gramos(total.gramos)}</b>
              </span>
              {total.filamentos.length > 1
                ? total.filamentos.map((f) => <Filamento key={f.indice} color={f.color} texto={`${f.tipo} ${gramos(f.gramos)}`} />)
                : null}
            </div>
          ) : (
            <div className="flex gap-3 rounded-lg bg-justo-bg px-4 py-3 text-[13px] leading-5 text-justo-fg">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              <div>
                <b className="font-semibold">Este archivo no está laminado</b>, así que no trae tiempo ni gramos
                {total.faltan < elegidas.length ? " de todas las placas" : ""}. Abrilo en Bambu Studio u OrcaSlicer, tocá <b className="font-semibold">Laminar todo</b> y
                guardalo con <b className="font-semibold">Ctrl+S</b>. Después cargalo de nuevo, o completá gramos y tiempo a mano.
              </div>
            </div>
          )}

          {proyecto.filamentos.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span>{proyecto.filamentos.length === 1 ? "Filamento del proyecto:" : `${proyecto.filamentos.length} filamentos en el proyecto:`}</span>
              {proyecto.filamentos.map((f) => (
                <Filamento key={f.indice} color={f.color} texto={f.tipo} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function BotonPlaca({ activo, onClick, titulo, placas }: { activo: boolean; onClick: () => void; titulo: string; placas: PlacaProyecto[] }) {
  const t = sumarPlacas(placas);
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "flex flex-col items-start rounded-md border px-3 py-1.5 text-left text-[13px] transition-colors",
        activo ? "border-transparent bg-action text-on-action" : "border-line-strong bg-surface-sunken hover:border-ink-subtle",
      )}
    >
      <span className="font-semibold">{titulo}</span>
      {t.faltan === 0 ? (
        <span className={cn("tabular text-[11px]", activo ? "opacity-75" : "text-ink-muted")}>
          {formatDuracion(Math.round(t.segundos / 60))} · {gramos(t.gramos)}
        </span>
      ) : null}
    </button>
  );
}

function Filamento({ color, texto }: { color: string; texto: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-xs text-ink">
      <span aria-hidden className="size-2.5 rounded-full border border-line-strong" style={{ background: color }} />
      {texto}
    </span>
  );
}
