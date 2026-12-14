/** Tipos de la app, en pesos y proporciones. La base guarda centavos (ver lib/datos/leer.ts). */

export type Taller = {
  id: string;
  nombre: string;
  /** Multiplicador sobre el costo de impresión que se busca (×3). */
  multObjetivo: number;
  /** Por debajo de este multiplicador, no rinde (×2). */
  multMinimo: number;
  precioKwh: number;
  horaTrabajo: number;
  reservaFallas: number;
};

export type Impresora = {
  id: string;
  nombre: string;
  modelo: string | null;
  /** Desgaste por hora de uso (compra ÷ horas de vida útil). */
  amortizacionHora: number;
  consumoWatts: number;
};

export type CanalVenta = {
  id: string;
  nombre: string;
  comisionPct: number;
  cargoFijo: number;
  iibbPct: number;
};

export type TipoInsumo = "filamento" | "insumo" | "packaging";
export type UnidadInsumo = "g" | "u" | "ml";

export type PrecioInsumo = { id: string; precioPresentacion: number; vigenteDesde: string; fuente: string | null };

export type Insumo = {
  id: string;
  tipo: TipoInsumo;
  nombre: string;
  material: string | null;
  colorHex: string | null;
  unidad: UnidadInsumo;
  /** Cantidad por presentación: 1000 g por bobina, 50 u por bolsa. */
  presentacion: number;
  activo: boolean;
  /** Historial, del más nuevo al más viejo. */
  precios: PrecioInsumo[];
  /** Precio por gramo / unidad / ml de hoy; null si nunca se cargó precio. */
  precioUnidad: number | null;
  /** Variación del último precio contra el anterior (0.12 = subió 12%). */
  variacion: number | null;
};

export type Producto = {
  id: string;
  nombre: string;
  descripcion: string | null;
  impresoraId: string | null;
  unidadesPorPlaca: number;
  minutosImpresion: number;
  minutosTrabajo: number;
  /** null = usa la del taller. */
  reservaFallas: number | null;
  activo: boolean;
};

export type LineaProducto = { id: string; productoId: string; insumoId: string; cantidad: number; orden: number };
export type PrecioProducto = { productoId: string; canalId: string; precio: number };

export const UNIDAD_TEXTO: Record<UnidadInsumo, string> = { g: "g", u: "u", ml: "ml" };
export const TIPO_TEXTO: Record<TipoInsumo, string> = { filamento: "Filamento", insumo: "Insumo", packaging: "Packaging" };
