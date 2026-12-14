const pesos = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

/** $412.300 · −$50 (signo menos real, sin decimales). */
export function formatARS(valor: number): string {
  const redondeado = Math.round(valor);
  const texto = `$${pesos.format(Math.abs(redondeado))}`;
  return redondeado < 0 ? `−${texto}` : texto;
}

/** 34% · −4% (proporción 0..1 → porcentaje entero). */
export function formatPct(proporcion: number): string {
  const n = Math.round(proporcion * 100);
  return n < 0 ? `−${Math.abs(n)}%` : `${n}%`;
}

/** 200 min → "3 h 20 min". */
export function formatDuracion(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = Math.round(minutos % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const multiplicador = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

/** 3 → "×3" · 2.44 → "×2,4". */
export function formatMult(valor: number): string {
  return `×${multiplicador.format(valor)}`;
}
