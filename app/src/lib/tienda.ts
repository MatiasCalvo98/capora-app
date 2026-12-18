import { z } from "zod";
import { formatARS } from "./format";

export const estados = {
  inmediata: "Entrega inmediata",
  pedido: "Bajo pedido",
  consultar: "Consultar disponibilidad",
  agotado: "Agotado",
};
export const ruta = z.string().regex(/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/);
const texto = (max: number) => z.string().trim().max(max);
const tel = z.string().regex(/^\d{8,15}$/);
const foto = z.uuid().nullable();
const precio = z.number().int().min(1).max(100000000000).nullable();
const opciones = z.array(texto(40).min(1)).max(20);
export const perfil = z.object({
  slug: ruta,
  activa: z.boolean(),
  nombre: texto(80).min(2),
  bio: texto(350),
  ubicacion: texto(90),
  entrega: texto(160),
  telefono: tel,
  instagram: z.string().regex(/^[a-zA-Z0-9._]{0,30}$/),
  web: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(250)]),
  logo: foto,
  portada: foto,
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .nullable(),
  sinMarca: z.boolean(),
});
const comercial = z.object({
  id: z.uuid(),
  nombre: texto(90).min(1),
  descripcion: texto(1400),
  categoria: texto(50),
  material: texto(100),
  medidas: texto(100),
  plazo: texto(80),
  personalizacion: texto(160),
  colores: opciones,
  tamanos: opciones,
  fotos: z.array(z.uuid()).max(8),
  estado: z.enum(["inmediata", "pedido", "consultar", "agotado"] as const),
  destacado: z.boolean(),
  precio,
  promo: precio.nullish(),
  desde: z.number().int().min(2).max(999).nullish(),
  descuento: z.number().int().min(1).max(90).nullish(),
  vence: z.union([z.literal(""), z.iso.date()]).optional(),
});
export const ficha = comercial
  .extend({ publicada: z.boolean() })
  .refine(
    (f) =>
      (!f.promo || (!!f.precio && f.promo < f.precio)) &&
      !!f.descuento === !!f.desde &&
      (!f.desde || !!f.precio) &&
      (!f.vence || !!f.promo),
  );
export const publica = perfil.omit({ activa: true }).extend({ pro: z.boolean(), productos: z.array(comercial) });
const cantidad = z.number().int().min(1).max(999);
export const seleccion = z.object({
  id: z.uuid(),
  cantidad,
  detalle: texto(80),
  colores: texto(40),
  tamanos: texto(40),
  precio,
});
export const consulta = z
  .object({
    nombre: texto(100).min(2),
    telefono: tel,
    mensaje: texto(1200),
    cantidad,
    items: z.array(seleccion).max(20),
    sitio: z.literal(""),
  })
  .refine((c) => c.items.length || c.mensaje.length >= 5);
export type Perfil = z.infer<typeof perfil>;
export type Ficha = z.infer<typeof ficha> & { costo: number };
export type Publicada = z.infer<typeof comercial>;
export type Tienda = z.infer<typeof publica>;
export type Seleccion = z.infer<typeof seleccion>;
export type Consulta = {
  id: string;
  nombre: string;
  telefono: string;
  creada: string;
  mensaje: string;
  referencia: string | null;
  cerrada: boolean;
  pedido: string | null;
  items: { nombre: string; precio: number | null; cantidad: number; id?: string }[];
};
export type PanelTienda = {
  perfil: Perfil | null;
  fichas: Ficha[];
  visibles: string[];
  consultas: Consulta[];
  metricas: Record<string, number>;
  pendientes: number;
  total: number;
  pedidos: number;
};
export const imagen = (id: string) => "/api/tienda/" + id;
export const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const slugPara = (s: string) =>
  normalizar(s)
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 48)
    .replace(/^-|-$/g, "");
export const importe = (c: number) =>
  c % 100 ? "$" + (c / 100).toLocaleString("es-AR", { minimumFractionDigits: 2 }) : formatARS(c / 100);

export function unitario(p: Publicada, n: number) {
  const base = p.promo ?? p.precio;
  return base && p.desde && p.descuento && n >= p.desde
    ? Math.max(1, Math.round((base * (100 - p.descuento)) / 100))
    : base;
}
export function resumen(productos: Publicada[], items: Seleccion[]) {
  let total: number | null = 0;
  const lineas = items.map((i) => {
    const p = productos.find((p) => p.id === i.id);
    if (!p || p.estado === "agotado") throw Error("Producto no disponible");
    const precio = unitario(p, i.cantidad);
    if (precio == null) total = null;
    else if (total != null) total += precio * i.cantidad;
    return [
      i.cantidad + " × " + p.nombre,
      i.colores,
      i.tamanos,
      i.detalle,
      precio ? importe(precio * i.cantidad) : "A cotizar",
    ]
      .filter(Boolean)
      .join(" · ");
  });
  const monto = total == null ? "A cotizar" : importe(total);
  return { monto, mensaje: ["¡Hola! Me interesa pedir", ...lineas, "Total estimado · " + monto].join("\n") };
}
