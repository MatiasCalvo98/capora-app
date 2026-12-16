const estados = {
  IDLE: 'Disponible', PREPARE: 'Preparando', RUNNING: 'Imprimiendo', PAUSE: 'En pausa',
  FINISH: 'Finalizada', FAILED: 'Falló la impresión', SLICING: 'Laminando',
  INIT: 'Iniciando', OFFLINE: 'Fuera de línea'
}
function entero(n, max = 1000000) {
  if (typeof n === 'string' && /^\d+$/.test(n)) n = Number(n)
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null
}
function hex(n) {
  const v = entero(n, 0xffffffff)
  return v === null ? null : v.toString(16).toUpperCase().padStart(8,'0')
}

// Un mensaje parcial no reemplaza toda la lectura. Nunca guardar el payload crudo.
export function actualizar(anterior, mensaje, ahora = Date.now()) {
  const p = mensaje?.print
  if (p?.command !== 'push_status') return anterior
  const nuevo = ['PREPARE','RUNNING'].includes(p.gcode_state) &&
    ['IDLE','FINISH','FAILED'].includes(anterior?.estado)
  const d = nuevo || p.msg === 0 ? {} : {...anterior}
  if (p.gcode_state !== undefined) d.estado = Object.hasOwn(estados,p.gcode_state) ? p.gcode_state : null
  if (p.mc_percent !== undefined) d.porcentaje = entero(p.mc_percent,100)
  if (p.mc_remaining_time !== undefined) d.minutos = entero(p.mc_remaining_time)
  if (p.layer_num !== undefined) d.capa = entero(p.layer_num)
  if (p.total_layer_num !== undefined) d.capas = entero(p.total_layer_num)
  if (p.print_error !== undefined) {
    const codigo = hex(p.print_error)
    d.error = codigo === '00000000' ? null : codigo
  }
  // La A1 puede limpiar print_error y volver a cero antes de la próxima lectura del panel.
  d.cancelada = !nuevo && (d.estado === 'FAILED' || ['RUNNING','PAUSE','PREPARE'].includes(d.estado)) &&
    (d.error === '0300400C' || !!anterior?.cancelada)
  if (d.estado === 'FAILED' && !d.porcentaje && anterior?.porcentaje) d.porcentaje = anterior.porcentaje
  if (Array.isArray(p.hms)) d.avisos = p.hms.slice(0,10)
    .filter(h => hex(h?.attr) && hex(h?.code)).map(h => hex(h.attr) + '-' + hex(h.code))
  d.recibido = ahora
  return d
}

export function resumen(d, ahora = Date.now()) {
  if (!d || ahora - d.recibido > 45000) return {estado:'Sin datos recientes', activo:false, alerta:'Esperando una nueva lectura.'}
  const trabajo = ['RUNNING','PAUSE','PREPARE','FAILED','FINISH'].includes(d.estado)
  const avisos = []
  const cancelada = d.estado === 'FAILED' && d.cancelada
  if (d.estado === 'FAILED' && !cancelada) avisos.push('La impresora informó una falla.')
  if (d.estado === 'PAUSE') avisos.push('La impresión está pausada.')
  if (d.estado === 'OFFLINE') avisos.push('La máquina figura desconectada.')
  if (d.error && d.error !== '0300400C') avisos.push('Error ' + d.error)
  if (d.avisos?.length) avisos.push('Avisos HMS · ' + d.avisos.join(', '))
  return { estado: cancelada ? 'Cancelada' : estados[d.estado] ?? 'Esperando estado', activo:d.estado === 'RUNNING',
    alerta: avisos.join(' · '), recibido:d.recibido,
    porcentaje:trabajo ? d.porcentaje : null, minutos:trabajo && d.estado!=='FAILED' ? d.minutos : null,
    capa:trabajo ? d.capa : null, capas:trabajo ? d.capas : null }
}
