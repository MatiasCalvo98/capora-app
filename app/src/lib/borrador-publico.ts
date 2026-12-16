import { z } from "zod";
import { estimar, type Entrada } from "./primera-cotizacion";

export const CLAVE = "capora-cotizacion-v1";
const campo = z.string().max(30);
const esquema = z.object({
  vence: z.number(),
  entrada: z.object({
    nombre: z.string().max(200), modelo: z.string().max(160),
    watts: campo, desgaste: campo, kwh: campo, hora: campo, horas: campo, minutos: campo,
    trabajo: campo, unidades: campo, reserva: campo, extra: campo, comision: campo,
    materiales: z.array(z.object({ gramos: campo, kilo: campo, indice: z.number().int().positive() })).min(1).max(64),
  }),
});

export function recuperar(texto: string | null, ahora: number): Entrada | null {
  if (!texto || texto.length > 32000) return null;
  try {
    const { entrada, vence } = esquema.parse(JSON.parse(texto));
    return vence > ahora && estimar(entrada).resultado ? entrada : null;
  } catch {
    return null;
  }
}

export function recordar(entrada: Entrada) {
  try {
    const ahora = Date.now();
    const texto = JSON.stringify({ entrada, vence: ahora + 86400000 });
    if (!recuperar(texto, ahora)) return false;
    localStorage.setItem(CLAVE, texto);
    return true;
  } catch {
    return false;
  }
}

export function leerBorrador() {
  try {
    const entrada = recuperar(localStorage.getItem(CLAVE), Date.now());
    if (!entrada) localStorage.removeItem(CLAVE);
    return entrada;
  } catch {
    return null;
  }
}

/** Otra pestaña puede haber iniciado una receta distinta mientras se guardaba. */
export function terminarBorrador(inicial: Entrada) {
  try {
    if (JSON.stringify(leerBorrador()) === JSON.stringify(inicial)) localStorage.removeItem(CLAVE);
  } catch {
    // La receta ya está guardada. El bloqueo del navegador no debe impedir abrirla.
  }
}
