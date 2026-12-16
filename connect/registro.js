import { randomUUID } from 'node:crypto'

const activas = ['Imprimiendo', 'Preparando', 'En pausa', 'Laminando']
const finales = ['Finalizada', 'Falló la impresión', 'Interrumpida', 'Cancelada']

// El identificador pertenece a la placa. El pedido es un dato opcional de Capora.
export function acumular(prev, d) {
  if (!d.recibido || d.recibido <= (prev.recibido ?? 0)) return null
  const anterior = activas.includes(prev.estado) ? prev.trabajo : null
  let estado = d.estado
  if (anterior && estado === 'Disponible') estado = 'Interrumpida'
  if (!activas.includes(estado) && !finales.includes(estado) && estado !== 'Disponible') return null
  // Conservar la referencia solo mientras se siga informando la misma falla.
  const fallida = prev.estado === 'Falló la impresión' ? prev.trabajo || prev.fallida : null
  const correccion = estado === 'Cancelada' && fallida
  const trabajo = anterior || correccion || (activas.includes(estado) ? randomUUID() : null)
  const delta = (d.recibido - prev.recibido) / 1000
  const transcurrido = anterior && delta <= 60 && prev.estado !== 'En pausa' ? delta : 0
  return {
    trabajo,
    estado,
    recibido: d.recibido,
    fallida: estado === 'Falló la impresión' ? fallida : null,
    segundos: anterior || correccion || fallida && estado === 'Falló la impresión' ? prev.segundos + transcurrido : 0,
    porcentaje: finales.includes(estado) && estado !== 'Finalizada' && !d.porcentaje && (anterior || fallida)
      ? prev.porcentaje ?? d.porcentaje ?? null : d.porcentaje ?? null,
    capa: d.capa ?? null,
    capas: d.capas ?? null,
    minutos: d.minutos ?? null,
    alerta: d.alerta?.slice(0, 300) || null,
  }
}
