import { strFromU8, unzipSync } from "fflate";

/**
 * Lectura de proyectos 3MF de Bambu Studio / OrcaSlicer.
 * Solo se descomprimen los archivos de Metadata (unos KB), nunca las mallas.
 * - project_settings.config: impresora, filamentos, altura de capa, relleno.
 * - model_settings.config: las placas y sus nombres.
 * - slice_info.config: tiempo y gramos por placa (solo si se laminó antes de guardar).
 */

export type FilamentoProyecto = { indice: number; tipo: string; color: string };
export type FilamentoUsado = FilamentoProyecto & { gramos: number };
export type PlacaProyecto = {
  indice: number;
  nombre: string;
  segundos: number | null;
  gramos: number | null;
  filamentos: FilamentoUsado[];
};
export type Proyecto3mf = {
  nombre: string;
  aplicacion: string | null;
  disenador: string | null;
  impresora: string | null;
  alturaCapa: number | null;
  relleno: string | null;
  soportes: boolean;
  filamentos: FilamentoProyecto[];
  placas: PlacaProyecto[];
  /** Todas las placas traen tiempo y peso. */
  laminado: boolean;
};

export type Archivos3mf = { modelo?: string; ajustes?: string; placas?: string; laminado?: string };

const RUTAS = {
  modelo: "3D/3dmodel.model",
  ajustes: "Metadata/project_settings.config",
  placas: "Metadata/model_settings.config",
  laminado: "Metadata/slice_info.config",
} as const;

export class Error3mf extends Error {}

/** Abre un .3mf (o .gcode.3mf) y lo interpreta. */
export async function abrir3mf(archivo: File): Promise<Proyecto3mf> {
  const datos = new Uint8Array(await archivo.arrayBuffer());
  let crudo: Record<string, Uint8Array>;
  try {
    const buscados = new Set<string>(Object.values(RUTAS));
    crudo = unzipSync(datos, { filter: (f) => buscados.has(f.name) });
  } catch {
    throw new Error3mf("No se pudo abrir: no parece un archivo 3MF.");
  }
  const leer = (ruta: string) => (crudo[ruta] ? strFromU8(crudo[ruta]) : undefined);
  if (!crudo[RUTAS.modelo]) throw new Error3mf("El archivo no tiene un modelo 3MF adentro.");
  return interpretar3mf(archivo.name, {
    modelo: leer(RUTAS.modelo),
    ajustes: leer(RUTAS.ajustes),
    placas: leer(RUTAS.placas),
    laminado: leer(RUTAS.laminado),
  });
}

const entidades = (t: string) =>
  t.replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, e: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'" })[e] ?? _);
const atributos = (etiqueta: string) => Object.fromEntries([...etiqueta.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const metadatos = (bloque: string) =>
  Object.fromEntries([...bloque.matchAll(/<metadata key="([^"]+)" value="([^"]*)"\s*\/>/g)].map((m) => [m[1], m[2]]));
const numero = (v: unknown) => {
  const x = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(x) ? x : null;
};
const lista = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === "string" ? [v] : []);
const color = (c: string | undefined) => (c && /^#[0-9a-f]{6}/i.test(c) ? c.slice(0, 7).toUpperCase() : "#888888");

/** Nombre legible a partir del nombre de archivo. */
export function nombreDeArchivo(archivo: string) {
  return archivo
    .replace(/\.gcode\.3mf$|\.3mf$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Interpreta el contenido de texto de un 3MF. Pura: se prueba sin archivos. */
export function interpretar3mf(nombreArchivo: string, a: Archivos3mf): Proyecto3mf {
  const meta = Object.fromEntries([...(a.modelo ?? "").matchAll(/<metadata name="([^"]+)">([^<]*)<\/metadata>/g)].map((m) => [m[1], entidades(m[2].trim())]));

  let ajustes: Record<string, unknown> = {};
  try {
    ajustes = a.ajustes ? JSON.parse(a.ajustes) : {};
  } catch {
    ajustes = {};
  }
  const tipos = lista(ajustes.filament_type);
  const colores = lista(ajustes.filament_colour);
  const filamentos: FilamentoProyecto[] = tipos.map((tipo, i) => ({ indice: i + 1, tipo, color: color(colores[i]) }));

  // Placas declaradas en el proyecto, con su nombre.
  const declaradas = [...(a.placas ?? "").matchAll(/<plate>([\s\S]*?)<\/plate>/g)].map((m) => metadatos(m[1]));
  // Placas laminadas: tiempo (s) y peso (g).
  const laminadas = new Map<number, Omit<PlacaProyecto, "nombre">>();
  for (const m of (a.laminado ?? "").matchAll(/<plate>([\s\S]*?)<\/plate>/g)) {
    const md = metadatos(m[1]);
    const indice = numero(md.index);
    if (indice == null) continue;
    const usados = [...m[1].matchAll(/<filament\b[^>]*\/?>/g)].map((f) => {
      const at = atributos(f[0]);
      return { indice: numero(at.id) ?? 0, tipo: at.type ?? "", color: color(at.color), gramos: numero(at.used_g) ?? 0 };
    });
    laminadas.set(indice, { indice, segundos: numero(md.prediction), gramos: numero(md.weight), filamentos: usados.filter((f) => f.gramos > 0) });
  }

  const indices = declaradas.length > 0 ? declaradas.map((d, i) => numero(d.plater_id) ?? i + 1) : [...laminadas.keys()];
  const placas: PlacaProyecto[] = indices.map((indice, i) => {
    const l = laminadas.get(indice);
    const nombre = entidades(declaradas[i]?.plater_name ?? "").trim();
    return {
      indice,
      nombre: nombre || `Placa ${indice}`,
      segundos: l?.segundos && l.segundos > 0 ? l.segundos : null,
      gramos: l?.gramos && l.gramos > 0 ? l.gramos : null,
      filamentos: l?.filamentos ?? [],
    };
  });

  return {
    nombre: meta.Title || nombreDeArchivo(nombreArchivo),
    aplicacion: meta.Application ?? null,
    disenador: meta.Designer || null,
    impresora: typeof ajustes.printer_model === "string" && ajustes.printer_model ? ajustes.printer_model : null,
    alturaCapa: numero(ajustes.layer_height),
    relleno: typeof ajustes.sparse_infill_density === "string" ? ajustes.sparse_infill_density : null,
    soportes: ajustes.enable_support === "1" || ajustes.enable_support === true,
    filamentos,
    placas,
    laminado: placas.length > 0 && placas.every((p) => p.segundos != null && p.gramos != null),
  };
}

/** Suma tiempo, peso y filamentos de las placas elegidas (las que tengan datos). */
export function sumarPlacas(placas: PlacaProyecto[]) {
  const conDatos = placas.filter((p) => p.segundos != null && p.gramos != null);
  const porFilamento = new Map<number, FilamentoUsado>();
  for (const p of conDatos)
    for (const f of p.filamentos) {
      const previo = porFilamento.get(f.indice);
      porFilamento.set(f.indice, previo ? { ...previo, gramos: previo.gramos + f.gramos } : { ...f });
    }
  return {
    segundos: conDatos.reduce((s, p) => s + (p.segundos ?? 0), 0),
    gramos: Math.round(conDatos.reduce((s, p) => s + (p.gramos ?? 0), 0) * 100) / 100,
    filamentos: [...porFilamento.values()].sort((x, y) => y.gramos - x.gramos),
    faltan: placas.length - conDatos.length,
  };
}
