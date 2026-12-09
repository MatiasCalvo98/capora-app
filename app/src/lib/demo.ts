/**
 * Datos de ejemplo hasta conectar Supabase. Los costos de la receta del soporte se calculan
 * con lib/costos para que la pantalla muestre resultados reales del motor, no números fijos.
 */
import { costoReceta, type Canal, type Receta } from "./costos";

export const mercadoLibre: Canal = { nombre: "Mercado Libre", comisionPct: 0.15, cargoFijo: 1100, iibbPct: 0.035 };

export const recetaSoporte: Receta = {
  unidadesPorPlaca: 4,
  reservaFallas: 0.05,
  lineas: [
    { concepto: "filamento", nombre: "PLA negro mate", cantidad: 96, precioUnitario: 18900 / 1000 },
    { concepto: "filamento", nombre: "PETG transparente", cantidad: 32, precioUnitario: 21500 / 1000 },
    { concepto: "impresora", nombre: "Bambu Lab A1", cantidad: 200, precioUnitario: 420 / 60 },
    { concepto: "tiempo", nombre: "Lijado y armado", cantidad: 20, precioUnitario: 6000 / 60 },
    { concepto: "insumo", nombre: "Imanes de neodimio 10 mm", cantidad: 8, precioUnitario: 156 },
    { concepto: "packaging", nombre: "Caja kraft con logo", cantidad: 4, precioUnitario: 260 },
  ],
};

export type ProductoDemo = {
  id: string;
  nombre: string;
  receta: string;
  costoUnidad: number;
  precioML: number;
  unidadesPorPlaca: number;
  minutosPlaca: number;
};

export const productos: ProductoDemo[] = [
  { id: "soporte", nombre: "Soporte para auriculares", receta: "Placa de 4 · PLA + PETG", costoUnidad: costoReceta(recetaSoporte).porUnidad, precioML: 6900, unidadesPorPlaca: 4, minutosPlaca: 200 },
  { id: "llaveros", nombre: "Llaveros con nombre × 10", receta: "Set de 10 · PLA multicolor", costoUnidad: 3400, precioML: 9500, unidadesPorPlaca: 1, minutosPlaca: 110 },
  { id: "organizador", nombre: "Organizador de escritorio", receta: "PETG · 2 piezas", costoUnidad: 4800, precioML: 14900, unidadesPorPlaca: 1, minutosPlaca: 370 },
  { id: "maceta", nombre: "Maceta geométrica M", receta: "PLA mate · placa de 2", costoUnidad: 1900, precioML: 5200, unidadesPorPlaca: 2, minutosPlaca: 300 },
  { id: "lampara", nombre: "Lámpara luna 15 cm", receta: "PLA blanco · 9 h", costoUnidad: 7900, precioML: 11500, unidadesPorPlaca: 1, minutosPlaca: 540 },
];

export const entregas = [
  { dia: "MIÉ", fecha: 10, cliente: "Estudio Nativo", detalle: "40 llaveros con logo · Seña cobrada" },
  { dia: "JUE", fecha: 11, cliente: "Martina G.", detalle: "Lámpara luna 15 cm · Falta cobrar $5.750" },
  { dia: "VIE", fecha: 12, cliente: "Café Ruta 3", detalle: "12 macetas M · Seña cobrada" },
];
