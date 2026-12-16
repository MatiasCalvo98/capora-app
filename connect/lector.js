import mqtt from 'mqtt'
import { seguridad } from './red.js'
import { actualizar, resumen } from './estado.js'
import { recordar } from './enlace.js'

export function motivo(e) {
  if (e?.code === 'SERIE') return 'El modelo o la serie del certificado no coincide.'
  if (/CERT|ISSUER|SELF_SIGNED|UNABLE_TO_VERIFY/.test(e?.code)) return 'No se pudo verificar el certificado. Revisá Bambu Studio.'
  if ([4,5,134,135].includes(e?.code)) return 'Acceso rechazado. Revisá el código de red de esta impresora.'
  return 'Sin respuesta. Revisá la conexión y el acceso LAN de la impresora.'
}

export function leer(equipo, codigo, ca, conectar = mqtt.connect, {guardar=false, guardado=false, persistir=recordar}={}) {
  const { ip, serie, modelo } = equipo
  const topic = 'device/' + serie
  let fase = 'Conectando', error = '', datos, cerrado = false, conectado = false
  let acceso = guardado ? 'guardado' : guardar ? 'pendiente' : 'temporal'
  function cambiarAcceso(recordarEnPC) {
    if (!conectado || cerrado || typeof recordarEnPC !== 'boolean') return false
    try {
      persistir(modelo, serie, recordarEnPC ? codigo : null)
      acceso = recordarEnPC ? 'guardado' : 'temporal'
      return true
    } catch {
      acceso = recordarEnPC ? 'error' : 'error-olvidar'
      return false
    }
  }
  const cliente = conectar({
    host:ip, port:8883, protocol:'mqtts', ...seguridad(ca, modelo, serie),
    username:'bblp', password:codigo, protocolVersion:4, clean:true,
    keepalive:25, connectTimeout:9000, reconnectPeriod:0, resubscribe:false
  })

  function cerrar(mensaje = '') {
    if (cerrado) return
    cerrado = true
    error = mensaje
    datos = null
    cliente.options.reconnectPeriod = 0
    cliente.end(true)
    delete cliente.options.password
    codigo = undefined
  }
  cliente.on('error', e => {
    // Reintentar solo fallos transitorios después de autenticar la conexión.
    if (cliente.options.reconnectPeriod && ['ECONNRESET','ECONNREFUSED','EHOSTUNREACH','ENETUNREACH','ETIMEDOUT','EPIPE'].includes(e?.code)) return
    cerrar(motivo(e))
  })
  cliente.on('close', () => {
    if (cerrado) return
    if (!cliente.options.reconnectPeriod) return cerrar('No se pudo iniciar sesión. Revisá el código y la red.')
    conectado = false
    datos = null
    fase = 'Reconectando'
  })
  cliente.on('connect', () => {
    if (cerrado) return
    conectado = true
    cliente.options.reconnectPeriod = 15000
    fase = 'Esperando lectura'
    if (acceso === 'pendiente') cambiarAcceso(true)
    cliente.subscribe(topic + '/report', { qos:0 }, (err, grants) => {
      if (cerrado) return
      if (err || !grants?.length || grants[0].qos === 128) return cerrar('No se pudo suscribir a los reportes.')
      // Única solicitud admitida. Pide el estado inicial porque luego llegan solo cambios.
      cliente.publish(topic + '/request', JSON.stringify({pushing:{sequence_id:'0',command:'pushall'}}), {qos:0})
    })
  })
  cliente.on('message', (canal, buf) => {
    if (cerrado || !conectado || canal !== topic + '/report' || buf.length > 512000) return
    let mensaje
    try { mensaje = JSON.parse(buf.toString()) } catch { return }
    datos = actualizar(datos, mensaje)
  })
  return {
    cerrar,
    cambiarAcceso,
    vista: () => cerrado ? { fase:'lista', alerta:error } :
      { fase:'monitor', estado:fase, activo:false, acceso, conectado, ...(datos && resumen(datos)) }
  }
}
