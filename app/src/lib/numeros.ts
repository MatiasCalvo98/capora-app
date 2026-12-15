/**
 * Lectura de números como los escribe alguien en Argentina: "18.900", "18900,50", "$ 1.100", "15%".
 * Devuelve null si el texto está vacío o no es un número.
 */
export function leerNumero(texto: FormDataEntryValue | string | null | undefined): number | null {
  if (texto == null) return null;
  let t = String(texto).trim().replace(/[$%×x\s]/gi, "").replace(/−/g, "-");
  if (t === "") return null;
  if (t.includes(",")) {
    t = t.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) {
    t = t.replace(/\./g, "");
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** "15" o "15,5%" → 0.15 / 0.155. */
export function leerPorcentaje(texto: FormDataEntryValue | string | null | undefined): number | null {
  const n = leerNumero(texto);
  return n == null ? null : n / 100;
}

export const aCentavos = (pesos: number) => Math.round(pesos * 100);
export const aPesos = (centavos: number | string | null | undefined) => Number(centavos ?? 0) / 100;

/** Valor para un campo de texto: 0.15 → "15", 18900 → "18900". */
export const pctParaCampo = (p: number | null | undefined) => (p == null ? "" : String(Math.round(p * 10000) / 100).replace(".", ","));
export const numParaCampo = (n: number | null | undefined) => (n == null ? "" : String(Math.round(n * 1000) / 1000).replace(".", ","));
