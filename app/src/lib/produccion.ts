export const destinos = {
  libre: "Sin clasificar",
  pedido: "Pedido",
  stock: "Producción para stock",
  prueba: "Prueba o prototipo",
  personal: "Uso personal",
  regalo: "Regalo",
  mantenimiento: "Mantenimiento",
};
export type Destino = keyof typeof destinos;
export type Lectura = {
  estado: string;
  porcentaje: number | null;
  capa: number | null;
  capas: number | null;
  minutos: number | null;
  alerta: string | null;
  recibido: string;
};
export type Equipo = Lectura & { impresora_id: string; trabajo: string | null; vinculado: boolean };
export type Placa = Lectura & {
  id: string;
  impresora_id: string;
  inicio: string;
  fin: string | null;
  segundos: number;
  destino: Destino;
  pedido_id: string | null;
  unidades: number;
  nombre: string;
  watts: number;
  kwh: number;
  desgaste: number;
  material: number | null;
  gramos: number | null;
  insumo_id: string | null;
  confirmado: boolean;
  excluida: boolean;
  estimados: number | null;
  motivo: string | null;
};
export type Tanda = {
  id: string;
  impresora_id: string;
  pedido_id: string | null;
  creada: string;
  nombre: string;
  unidades: number;
  prioridad: number;
  estimados: number;
  fecha: string | null;
  impresion_id: string | null;
};
export const vigente = (fecha: string | null, ahora: number) => !!fecha && ahora - Date.parse(fecha) < 60000;
export const activas = ["Preparando", "Imprimiendo", "En pausa", "Laminando"];
export function usoMaquina(placas: Pick<Placa, "estado" | "excluida" | "segundos" | "watts" | "gramos">[]) {
  const trabajos = placas.filter((p) => !p.excluida);
  const contar = (estado: string) => trabajos.filter((p) => p.estado === estado).length;
  const fallas = contar("Falló la impresión"),
    exitos = contar("Finalizada");
  return {
    fallas,
    exitos,
    canceladas: contar("Cancelada"),
    interrumpidas: contar("Interrumpida"),
    tasa: fallas + exitos ? (fallas * 100) / (fallas + exitos) : null,
    segundos: trabajos.reduce((n, p) => n + p.segundos, 0),
    gramos: trabajos.reduce((n, p) => n + (p.gramos ?? 0), 0),
    energia: trabajos.reduce((n, p) => n + (p.segundos * p.watts) / 3600000, 0),
  };
}
export function avance(placas: Pick<Placa, "estado" | "unidades" | "porcentaje">[], cantidad: number) {
  let terminadas = 0,
    enCurso = 0,
    parcial = 0;
  for (const p of placas) {
    if (p.estado === "Finalizada") terminadas += p.unidades;
    if (activas.includes(p.estado)) {
      enCurso += p.unidades;
      parcial += (p.unidades * (p.porcentaje ?? 0)) / 100;
    }
  }
  return {
    terminadas,
    enCurso,
    pendientes: Math.max(0, cantidad - terminadas - enCurso),
    porcentaje: cantidad ? Math.min(100, Math.round((100 * (terminadas + parcial)) / cantidad)) : 0,
  };
}
export function tandasPendientes<T extends Pick<Tanda, "pedido_id">>(
  cola: T[],
  pedidos: { id: string; estado: string }[],
) {
  const abiertos = new Set(
    pedidos.filter((p) => ["imprimiendo", "por_imprimir"].includes(p.estado)).map((p) => p.id),
  );
  return cola.filter((t) => !t.pedido_id || abiertos.has(t.pedido_id));
}
export function planificar<T extends Pick<Tanda, "impresora_id" | "prioridad" | "estimados" | "creada">>(
  cola: T[],
  ocupado: Record<string, number>,
) {
  const reloj = { ...ocupado };
  return [...cola]
    .sort((a, b) => b.prioridad - a.prioridad || a.creada.localeCompare(b.creada))
    .map((t) => {
      const inicio = reloj[t.impresora_id] ?? 0;
      const fin = inicio + t.estimados;
      reloj[t.impresora_id] = fin;
      return { ...t, inicio, fin };
    });
}
export function estimarCosto(p: Pick<Placa, "segundos" | "watts" | "kwh" | "desgaste" | "material">) {
  const energia = Math.round((p.segundos * p.watts * p.kwh) / 3600000);
  const maquina = Math.round((p.segundos * p.desgaste) / 3600);
  const material = p.material ?? 0;
  return {
    energia: energia / 100,
    maquina: maquina / 100,
    material: material / 100,
    total: (energia + maquina + material) / 100,
  };
}
