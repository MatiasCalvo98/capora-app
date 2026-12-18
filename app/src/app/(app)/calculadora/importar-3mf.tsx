"use client";

import { registrarImportacion } from "../plan/acciones";
import { useRef, useState } from "react";
import { FileUp, TriangleAlert } from "lucide-react";
import { abrir3mf, Error3mf, datosDePlacas, sumarPlacas, type PlacaProyecto, type Proyecto3mf } from "@/lib/tresmf";
import { formatDuracion } from "@/lib/format";
import { cn } from "@/lib/utils";

export type DatosImportados = ReturnType<typeof datosDePlacas> & {
  nombre: string;
  impresora: string | null;
};


const gramos = (g: number) => `${g.toLocaleString("es-AR", { maximumFractionDigits: 3 })} g`;

/** Al cambiar de placa dentro del mismo archivo se pueden conservar las bobinas elegidas. */
export function Importar3mf({ onImportar, taller = false }: { taller?: boolean; onImportar: (d: DatosImportados, mismoArchivo: boolean) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [proyecto, setProyecto] = useState<Proyecto3mf | null>(null);
  const [seleccion, setSeleccion] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [encima, setEncima] = useState(false);

  const aplicar = (p: Proyecto3mf, indices: number[]) => {
    setSeleccion(indices);
    const placas = p.placas.filter((x) => indices.includes(x.indice));
    onImportar({ nombre: p.nombre, impresora: p.impresora, ...datosDePlacas(placas) }, p === proyecto);
  };

  const abrir = async (archivo: File | undefined) => {
    if (!archivo) return;
    setError(null);
    if (!/\.3mf$/i.test(archivo.name)) {
      setError("Elegí un archivo .3mf de Bambu Studio u OrcaSlicer.");
      return;
    }
    if (cargando) return;
    setCargando(true);
    try {
      const p = await abrir3mf(archivo);
      if (taller && p.laminado && p.placas.length > 0) {
        const mensaje=await registrarImportacion(crypto.randomUUID());
        if(mensaje){setError(mensaje);return;}
      }
      setProyecto(p);
      aplicar(p, p.placas.map((x) => x.indice));
    } catch (e) {
      setError(e instanceof Error3mf ? e.message : "No se pudo leer el archivo.");
    } finally {
      setCargando(false);
      if (entrada.current) entrada.current.value = "";
    }
  };

  const elegidas = proyecto?.placas.filter((x) => seleccion.includes(x.indice)) ?? [];
  const total = datosDePlacas(elegidas);
  const todas = elegidas.length === proyecto?.placas.length;
  const sinResultados = total.minutos == null && total.gramos == null && !total.filamentos.length;
  const esBambu = /^Bambu\s*Studio/i.test(proyecto?.aplicacion ?? "");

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
          <span className="block text-sm font-semibold">{cargando ? "Leyendo…" : proyecto ? "Cargar otro archivo" : "Cargá la placa laminada"}</span>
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
            <div className="break-words text-[15px] font-semibold">{proyecto.nombre}</div>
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
              <BotonPlaca activo={todas} onClick={() => aplicar(proyecto, proyecto.placas.map((x) => x.indice))} titulo={`Todas (${proyecto.placas.length})`} placas={proyecto.placas} />
              {proyecto.placas.map((p) => (
                <BotonPlaca key={p.indice} activo={!todas && seleccion.includes(p.indice)} onClick={() => {
                  const indices = todas ? [p.indice] : seleccion.includes(p.indice)
                    ? seleccion.filter((i) => i !== p.indice) : [...seleccion, p.indice];
                  if (indices.length) aplicar(proyecto, indices);
                }} titulo={p.nombre} placas={[p]} />
              ))}
            </div>
          ) : null}

          {total.minutos != null || total.gramos != null ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              {total.faltan ? <b>Subtotal parcial</b> : null}
              {total.minutos != null && <span className="tabular">{formatDuracion(total.minutos)}</span>}
              {total.gramos != null && <span className="tabular">{gramos(total.gramos)}</span>}
              {total.purga != null && <span>Purga incluida · {gramos(total.purga)}</span>}
              {total.soportes != null && <span>Soportes incluidos · {gramos(total.soportes)}</span>}
            </div>
          ) : null}
          {!elegidas.length || total.faltan > 0 || total.inconsistente ? (
            <div role="status" className="flex gap-3 rounded-lg bg-justo-bg px-4 py-3 text-[13px] leading-5 text-justo-fg">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {sinResultados ? (
                <div className="min-w-0">
                  <strong>{todas ? "El archivo no incluye el tiempo total ni los gramos." : "Faltan el tiempo y los gramos de la selección."}</strong>{" "}
                  {esBambu ? (
                    <>En Bambu Studio, después de laminar, abrí la flecha junto a <b>Imprimir placa</b> y elegí <b>Exportar la placa de impresión actual</b>. Cargá el <b>.gcode.3mf</b> que se genera.</>
                  ) : "Exportá la placa laminada y cargá el archivo resultante."}{" "}
                  También podés completar la receta a mano.
                </div>
              ) : (
                <div>
                  {total.faltan > 0 && (elegidas.length > 1
                    ? `Faltan datos en ${total.faltan} de ${elegidas.length} placas. `
                    : total.minutos == null ? "Falta el tiempo total. " : "Falta el peso total. ")}
                  {total.inconsistente ? "Revisá los gramos por material contra el peso total. " : ""}
                  Completá la receta a mano o cargá la placa exportada.
                </div>
              )}
            </div>
          ) : null}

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
