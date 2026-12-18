import { cache } from "react";
import { existsSync } from "node:fs";
import { leerPlan } from "./suscripcion";
import { leerImpresoras, sesion } from "./leer";
import { leerPedidos } from "./pedidos";
import { leerInventario } from "./inventario";
import { tandasPendientes, type Placa, type Tanda, type Equipo } from "../produccion";

async function filas<T>(tabla: string, orden: string, filtro?: string, pedido?: string) {
  const { supabase, tallerId } = await sesion();
  const lista: T[] = [];
  for (let i = 0; ; i += 500) {
    let q = supabase.from(tabla).select("*").eq("taller_id", tallerId);
    if (filtro) q = q.is(filtro, null);
    if (pedido) q = q.eq("pedido_id", pedido);
    const { data, error } = await q.order(orden, { ascending: false }).range(i, i + 499);
    if (error) throw error;
    lista.push(...(data as unknown as T[]));
    if (data.length < 500) return lista;
  }
}

export const leerEquipos = cache(() => filas<Equipo>("equipos_connect", "impresora_id"));
export const leerPlacas = cache((pedido?: string) => filas<Placa>("impresiones", "id", undefined, pedido));
export const leerCola = cache((pedido?: string) => filas<Tanda>("tandas", "id", "impresion_id", pedido));
export const produccion = cache(async () => {
  const { supabase, tallerId } = await sesion();
  const [plan, maquinas, equipos, impresiones, cola, pedidos, inv, eventos] = await Promise.all([
    leerPlan(),
    leerImpresoras(),
    leerEquipos(),
    leerPlacas(),
    leerCola(),
    leerPedidos(),
    leerInventario(),
    supabase
      .from("eventos_impresion")
      .select("impresion_id,momento,estado,porcentaje,alerta")
      .eq("taller_id", tallerId)
      .order("momento", { ascending: false })
      .limit(150),
  ]);
  if (eventos.error) throw eventos.error;
  const placas = [...impresiones].sort((a, b) => b.inicio.localeCompare(a.inicio));
  const instalador = process.env.CAPORA_CONNECT_DESCARGA;
  return {
    pro:plan.pro,
    puedeVincular:plan.pro||plan.uso.conexiones<plan.limites.conexiones,
    descarga:
      instalador && /^https:\/\//i.test(instalador)
        ? instalador
        : process.env.NODE_ENV === "production"
          ? "/descargas/windows/Capora-Connect.exe"
          : existsSync("public/descargas/Capora-Connect.exe")
            ? "/descargas/Capora-Connect.exe"
            : null,
    maquinas,
    equipos,
    placas,
    cola: tandasPendientes(cola, pedidos),
    pedidos: pedidos.map((p) => ({
      id: p.id,
      numero: p.numero,
      estado: p.estado,
      entrega: p.entrega,
      nombre: p.items
        .map((i) => i.descripcion)
        .join(" · ")
        .slice(0, 90),
      unidades: p.items.reduce((a, i) => a + i.cantidad, 0),
    })),
    materiales: [...inv.porId.values()]
      .filter((i) => i.activo && i.tipo === "filamento" && i.unidad === "g")
      .map((i) => ({ id: i.id, nombre: i.nombre, stock: inv.stock.get(i.id)?.fisico })),
    eventos: eventos.data as {
      impresion_id: string;
      momento: string;
      estado: string;
      porcentaje: number | null;
      alerta: string | null;
    }[],
    ahora: Date.now(),
  };
});
export type DatosProduccion = Awaited<ReturnType<typeof produccion>>;
