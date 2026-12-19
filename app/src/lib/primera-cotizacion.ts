import { cotizar } from "./cotizacion";
import { costoLinea, netoCanal } from "./costos";
import { leerNumero } from "./numeros";
import { DESGASTE_INICIAL, leerDesgaste } from "./desgaste";

export type Entrada = {
  nombre: string;
  modelo: string;
  watts: string;
  desgaste: string;
  kwh: string;
  hora: string;
  horas: string;
  minutos: string;
  trabajo: string;
  unidades: string;
  reserva: string;
  extra: string;
  comision: string;
  materiales: { gramos: string; kilo: string; indice: number }[];
};

export const florero: Entrada = {
  nombre: "Florero Espiral", modelo: "Prusa MK4", watts: "100", desgaste: String(DESGASTE_INICIAL), kwh: "200",
  hora: "6000", horas: "4", minutos: "0", trabajo: "10", unidades: "1", reserva: "5",
  extra: "240", comision: "15", materiales: [{ gramos: "160", kilo: "20000", indice: 1 }],
};

const numero = (s: string, decimales = 2, max = 1e8) => {
  const n = leerNumero(s);
  if (n == null || n < 0 || n > max || Math.abs(n * 10 ** decimales - Math.round(n * 10 ** decimales)) > 1e-5) return NaN;
  return n;
};

export function estimar(e: Entrada) {
  const h = numero(e.horas || "0", 0, 10000), m = numero(e.minutos || "0", 0, 599999);
  const minutosImpresion = h * 60 + m;
  const unidadesPorPlaca = numero(e.unidades, 0, 100000);
  const precioKwh = numero(e.kwh), horaTrabajo = numero(e.hora);
  const reservaFallas = numero(e.reserva, 2, 100) / 100;
  const minutosTrabajo = numero(e.trabajo || "0", 0, 100000);
  const extraPlaca = numero(e.extra || "0");
  const consumoWatts = numero(e.watts, 0, 100000), amortizacionHora = leerDesgaste(e.desgaste) ?? NaN;
  const comisionPct = numero(e.comision, 2, 99.99) / 100;
  if (!unidadesPorPlaca) return { error: "Indicá cuántas piezas completas obtenés." };
  if (!minutosImpresion) return { error: "Completá el tiempo de impresión en horas y minutos enteros." };
  if (![precioKwh, horaTrabajo, reservaFallas, minutosTrabajo, extraPlaca, consumoWatts, amortizacionHora, comisionPct].every(Number.isFinite))
    return { error: "Revisá los costos y porcentajes. Usá minutos y watts enteros, hasta dos decimales para importes y una comisión menor al 100%." };
  const lineas = e.materiales.map((f, i) => ({ insumoId: String(i), cantidad: numero(f.gramos, 3), indice: f.indice }));
  const insumos = new Map(lineas.map((l, i) => [l.insumoId, {
    nombre: "Filamento " + l.indice, tipo: "filamento" as const, precioUnidad: numero(e.materiales[i].kilo) / 1000,
  }]));
  if (!lineas.length || lineas.some(l => !l.cantidad || !insumos.get(l.insumoId)?.precioUnidad))
    return { error: "Completá los gramos y el precio por kilo de cada filamento." };
  const datos = { minutosImpresion, minutosTrabajo, unidadesPorPlaca, reservaFallas, precioKwh, extraPlaca };
  const taller = { precioKwh, horaTrabajo, reservaFallas, multObjetivo: 3, multMinimo: 2 };
  const canal = { id: "ejemplo", nombre: "Con comisión", comisionPct, cargoFijo: 0, iibbPct: 0 };
  const maquina = { nombre: e.modelo, consumoWatts, amortizacionHora };
  const r = cotizar(datos, lineas, insumos, maquina, taller, [canal], taller.multObjetivo);
  return { resultado: { ...r, datos, canal, maquina, horaTrabajo } };
}

export const venta = 12500;

export function simularVenta(comision: boolean, descuento: boolean, falla: boolean, precioLista = venta) {
  const { resultado: r } = estimar(florero);
  if (!r) throw new Error("Revisá la receta del florero.");
  const factorDescuento = descuento ? 0.9 : 1;
  const cobrado = precioLista * factorDescuento;
  const cargos = comision ? netoCanal(cobrado, r.canal).comision : 0;
  // Una reimpresión completa reemplaza la reserva por la pérdida de máquina y material.
  const merma = r.receta.lineas.filter(l => l.concepto === "filamento" || l.concepto === "impresora")
    .reduce((s, l) => s + costoLinea(l), 0);
  const costo = r.costo.subtotalImpresion + r.costo.insumos;
  const cobertura = falla ? merma : r.costo.reserva;
  const gananciaInicial = precioLista - r.costo.porUnidad;
  const netoObjetivo = costo + cobertura + gananciaInicial;
  const fraccion = (comision ? 1 - r.canal.comisionPct : 1) * factorDescuento;
  // Mínimo de lista en pesos enteros, antes del descuento y de la comisión.
  const listaObjetivo = Math.ceil(netoObjetivo / fraccion - 1e-9);
  return { cobrado, cargos, costo, cobertura, ganancia: cobrado - cargos - costo - cobertura, listaObjetivo };
}
