/**
 * Impresoras conocidas con su consumo promedio imprimiendo (en watts, aproximado).
 * Sirven para autocompletar el consumo; cada uno lo puede corregir.
 */
export const MODELOS_IMPRESORA = [
  { marca: "Bambu Lab", modelo: "A1 mini", watts: 80 },
  { marca: "Bambu Lab", modelo: "A1", watts: 95 },
  { marca: "Bambu Lab", modelo: "P1P", watts: 110 },
  { marca: "Bambu Lab", modelo: "P1S", watts: 120 },
  { marca: "Bambu Lab", modelo: "X1 Carbon", watts: 130 },
  { marca: "Bambu Lab", modelo: "H2D", watts: 210 },
  { marca: "Bambu Lab", modelo: "H2C", watts: 210 },
  { marca: "Prusa", modelo: "MK3S+", watts: 80 },
  { marca: "Prusa", modelo: "MK4", watts: 100 },
  { marca: "Prusa", modelo: "Core One", watts: 120 },
  { marca: "Prusa", modelo: "Mini+", watts: 60 },
  { marca: "Creality", modelo: "Ender 3 V2", watts: 110 },
  { marca: "Creality", modelo: "Ender 3 S1", watts: 120 },
  { marca: "Creality", modelo: "Ender 3 V3 SE", watts: 110 },
  { marca: "Creality", modelo: "K1", watts: 100 },
  { marca: "Creality", modelo: "K1 Max", watts: 130 },
  { marca: "Creality", modelo: "K2 Plus", watts: 200 },
  { marca: "Elegoo", modelo: "Neptune 4", watts: 110 },
  { marca: "Elegoo", modelo: "Neptune 4 Pro", watts: 120 },
  { marca: "Elegoo", modelo: "Centauri Carbon", watts: 120 },
  { marca: "Anycubic", modelo: "Kobra 2", watts: 110 },
  { marca: "Anycubic", modelo: "Kobra 3", watts: 120 },
  { marca: "Qidi", modelo: "X-Plus 3", watts: 150 },
] as const;

export const nombreModelo = (m: (typeof MODELOS_IMPRESORA)[number]) => `${m.marca} ${m.modelo}`;
export const buscarModelo = (nombre: string | null | undefined) => MODELOS_IMPRESORA.find((m) => nombreModelo(m) === nombre) ?? null;

/** Precio promedio del kWh para usar de referencia. */
export const KWH_PROMEDIO = 160;
