const pesos = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

/** $412.300 · −$50 (signo menos real, sin decimales). */
export function formatARS(valor: number): string {
  const redondeado = Math.round(valor);
  const texto = `$${pesos.format(Math.abs(redondeado))}`;
  return redondeado < 0 ? `−${texto}` : texto;
}

/** 34% · −4% (proporción 0..1 → porcentaje entero). */
export function formatPct(proporcion: number): string {
  const n = Math.round(proporcion * 10000) / 100;
  return `${n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("es-AR", { maximumFractionDigits: 2 })}%`;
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

/** "2026-12-30" o un timestamp → "30/12/2026". */
export function formatFecha(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

/** Suma días a una fecha "AAAA-MM-DD" (sin husos horarios). */
export function sumarDias(iso: string, dias: number): string {
  const f = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  f.setUTCDate(f.getUTCDate() + dias);
  return f.toISOString().slice(0, 10);
}

/** La fecha de hoy en Argentina, "AAAA-MM-DD". Llamar solo durante un pedido (no en el HTML estático). */
export function hoyAR(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
}

/** Cobros y saldos muestran los centavos cuando hay una fracción de peso. */
export function formatImporte(n: number) {
  if (Number.isInteger(n)) return formatARS(n);
  return "$" + n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
