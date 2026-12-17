import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { certificados, escuchar, local, modelos, verificar } from './red.js'
import { leer, motivo } from './lector.js'
import { enlace, hayAccesoGuardado, recordar } from './enlace.js'

const prueba = process.argv.includes('--prueba-local')
const puerto = prueba ? 3266 : 3260
const host = '127.0.0.1:' + puerto
const origen = 'http://' + host
const ca = certificados()
const destino = new URL('./destino.txt',import.meta.url)
let sitio
try { sitio = readFileSync(destino,'utf8').trim() } catch(e) { if(e.code!=='ENOENT') throw e }
const tarjetas = Object.keys(modelos).map(modelo => ({ modelo, nombre:modelos[modelo], enlace:enlace(modelo,{sitio}) }))
const recursos = new Map([
  ['/avisos-bambu.mjs', ['../app/src/lib/avisos-bambu.mjs','text/javascript']],
  ['/', ['index.html','text/html']], ['/panel.js', ['panel.js','text/javascript']],
  ['/estilos.css', ['estilos.css','text/css']]
])
// Reutilizar los colores originales sin depender del servidor de Next ni de su sesión.
const tokens = readFileSync(new URL('../app/src/app/globals.css',import.meta.url),'utf8')
  .split('@theme inline')[0].replace('@import "tailwindcss";','')

async function identificar(t, datos) {
  if (t.buscando || t.lector) return
  t.buscando = true
  t.error = ''
  t.equipo = null
  t.id = null
  try {
    t.equipo = await verificar(datos, ca)
    t.id = randomUUID()
    let clave
    try { clave=recordar(t.modelo,t.equipo.serie) }
    catch { t.error='Windows no pudo abrir el acceso guardado. Volvé a ingresar el código LAN.' }
    if(clave)t.lector=leer(t.equipo,clave,ca,undefined,{guardado:true})
  } catch (e) {
    t.error = motivo(e)
  } finally { t.buscando = false }
}

function vista(t) {
  const actual = t.lector?.vista()
  if (actual?.fase === 'lista') {
    t.error = actual.alerta
    t.lector = null
  }
  return { modelo:t.modelo, nombre:t.nombre, id:t.id,
    enlace:t.enlace.estado(t.equipo?.serie),
    accesoPendiente:!t.equipo && hayAccesoGuardado(t.modelo),
    serie:t.equipo?.serie.slice(-4), alerta:t.error,
    fase:t.buscando ? 'verificando' : t.equipo ? 'lista' : 'buscando', ...actual }
}

const server = createServer(async (req,res) => {
  if (process.env.CAPORA_TIENDA === '1') res.setHeader('X-Capora-Canal','Store')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
  function fin(status, obj = {}) {
    res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'})
    res.end(JSON.stringify(obj))
  }
  try {
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origen)) return fin(403)
    if (req.method === 'GET' && recursos.has(req.url)) {
      const [archivo,tipo] = recursos.get(req.url)
      const contenido = readFileSync(new URL(archivo,import.meta.url),'utf8')
      res.writeHead(200, {'Content-Type':tipo+'; charset=utf-8'})
      return res.end((archivo === 'estilos.css' ? tokens : '') + contenido)
    }
    if (req.headers['x-capora'] !== 'local') return fin(403)
    if (req.method === 'GET' && req.url === '/estado') return fin(200,tarjetas.map(vista))
    if (prueba) return fin(403)
    if (req.method !== 'POST' || req.headers.origin !== origen ||
        req.headers['content-type'] !== 'application/json') return fin(403)
    let raw = ''
    for await (const chunk of req) {
      raw += chunk
      if (raw.length > 1024) return fin(413)
    }
    const {modelo,ip,id,codigo,guardar} = JSON.parse(raw)
    const t = tarjetas.find(t => t.modelo === modelo)
    if (!t || t.buscando) return fin(409)
    if (req.url === '/verificar' && !t.lector && local(ip)) {
      await identificar(t, {modelo,ip})
      return fin(200)
    }
    if (!t.equipo || !id || id !== t.id) return fin(409)
    if(req.url==='/vincular') {
      if(typeof codigo!=='string'||!t.lector?.vista().recibido)return fin(400)
      return fin(await t.enlace.vincular(codigo,t.equipo.serie)?200:403)
    }
    if(req.url==='/olvidar')return fin(t.enlace.quitar()?200:409)
    if(req.url==='/recordar') {
      if(typeof guardar!=='boolean'||!t.lector?.vista().conectado)return fin(409)
      return fin(t.lector.cambiarAcceso(guardar)?200:500)
    }
    if (req.url === '/desconectar') {
      t.lector?.cerrar()
      t.lector = null
      t.error = ''
      t.id = randomUUID()
      return fin(200)
    }
    if (req.url !== '/conectar' || t.lector || !local(t.equipo.ip) ||
        typeof codigo !== 'string' || !/^[a-zA-Z0-9]{8}$/.test(codigo)) return fin(400)
    t.error = ''
    t.lector = leer(t.equipo,codigo,ca,undefined,{guardar:guardar===true})
    return fin(200)
  } catch { return fin(400) }
})
server.requestTimeout = 10000
if(!prueba)setInterval(()=>{
  for(const t of tarjetas){
    try {
      if(t.lector)t.enlace.actualizar(t.lector.vista(),t.equipo.serie)
      void t.enlace.sincronizar()
    } catch { t.error='Revisá el espacio disponible para guardar lecturas.' }
  }
},2000)
server.listen(puerto, '127.0.0.1', () => {
  console.log('Capora Connect · ' + origen)
  if (prueba) return
  const detener = escuchar(datos => {
    const t = tarjetas.find(i => i.modelo === datos.modelo)
    if (!t || t.buscando || t.lector || t.equipo || t.error) return
    identificar(t,datos)
  }, port => console.warn('No se pudo escuchar en UDP',port))
  server.on('close', detener)
})
