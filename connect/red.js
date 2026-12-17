import { createSocket } from 'node:dgram'
import { connect } from 'node:tls'
import { isIPv4 } from 'node:net'
import { networkInterfaces } from 'node:os'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const modelos = { N1: 'A1 mini', N2S: 'A1 Combo' }
const prefijos = { N1:'030', N2S:'039' }

export function coincide(modelo, serie) {
  return Object.hasOwn(modelos, modelo) && /^[A-Z0-9]{15}$/.test(serie ?? '') && serie.startsWith(prefijos[modelo])
}

function interfaces() {
  return Object.values(networkInterfaces()).flat().filter(i =>
    !i.internal && i.family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(i.address))
}

export function local(ip, redes = interfaces()) {
  if (!isIPv4(ip) || !/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(ip)) return false
  return !redes.some(i => i.address === ip) && redes.some(({ address, netmask }) => {
    const host = ip.split('.'), pc = address.split('.')
    return netmask.split('.').every((m, i) => (host[i] & m) === (pc[i] & m))
  })
}

export function anuncio(texto, ip, redes) {
  if (!local(ip, redes) || !/^NOTIFY \* HTTP\/1\.1/i.test(texto)) return
  const campos = new Map()
  for (const linea of texto.split(/\r?\n/)) {
    const i = linea.indexOf(':')
    if (i > 0) campos.set(linea.slice(0,i).toLowerCase(), linea.slice(i+1).trim())
  }
  const modelo = campos.get('devmodel.bambu.com')
  const serie = campos.get('usn')
  if (!coincide(modelo, serie)) return
  return { modelo, ip, serie }
}

// Solo escucha anuncios de las A1. No sondea direcciones de la red.
export function escuchar(recibir, error) {
  const sockets = [2021, 1990].map(port => {
    const socket = createSocket({ type: 'udp4', reuseAddr: true })
    socket.on('error', () => error(port))
    socket.on('message', (buf, info) => {
      if (buf.length > 4096 || !buf.toString().toLowerCase().includes('devmodel.bambu.com')) return
      const datos = anuncio(buf.toString(), info.address)
      if (datos) recibir(datos)
    })
    socket.bind(port, '0.0.0.0', () => {
      for (const i of interfaces()) {
        try { socket.addMembership('239.255.255.250', i.address) } catch { error(port) }
      }
    })
    return socket
  })
  return () => sockets.forEach(s => { try { s.close() } catch {} })
}

export function certificados() {
  return readFileSync(process.env.CAPORA_CA || join(process.env.ProgramFiles || 'C:/Program Files',
    'Bambu Studio','resources','cert','printer.cer'))
}

export function seguridad(ca, modelo, serie) {
  return {
    ca, minVersion: 'TLSv1.2', rejectUnauthorized: true,
    checkServerIdentity(_host, cert) {
      if (!coincide(modelo, cert.subject?.CN) || (serie && cert.subject.CN !== serie)) {
        return Object.assign(new Error('La serie del certificado no coincide.'), { code:'SERIE' })
      }
    }
  }
}

export function verificar({ip, modelo, serie}, ca) {
  if (!local(ip)) throw new Error('La IP debe pertenecer a la red privada de esta PC.')
  return new Promise((resolve, reject) => {
    const socket = connect({host:ip, port:8883, ...seguridad(ca, modelo, serie)}, () => {
      resolve({ip, modelo, serie:socket.getPeerCertificate().subject.CN})
      socket.destroy()
    })
    socket.setTimeout(6000, () => socket.destroy(new Error('Sin respuesta')))
    socket.on('error', reject)
    socket.on('close', () => reject(new Error('Conexión cerrada')))
  })
}
