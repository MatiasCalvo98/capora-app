import { escuchar, modelos, verificar, certificados } from './red.js'

const vistas = new Set()
const ca = certificados()
const cerrar = escuchar(({modelo, ip, serie}) => {
  if (vistas.has(serie) || vistas.size >= 2) return
  vistas.add(serie)
  const nombre = modelos[modelo]
  console.log(nombre, 'anunciada')
  verificar({ip, modelo, serie}, ca)
    .then(() => console.log(nombre, 'certificado y serie verificados'))
    .catch(e => console.log(nombre, e.code || 'sin respuesta TLS'))
}, port => console.log('No se pudo escuchar en UDP', port))
setTimeout(() => { cerrar(); console.log('A1 detectadas:', vistas.size) }, 18000)
