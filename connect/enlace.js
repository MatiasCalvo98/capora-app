import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { acumular } from './registro.js'

function proteger(valor, abrir = false) {
  // DPAPI del usuario de Windows. El secreto viaja por stdin, nunca por argumentos.
  const modo = abrir ? 'Unprotect' : 'Protect'
  const script =
    'Add-Type -AssemblyName System.Security; $a=[Convert]::FromBase64String([Console]::In.ReadToEnd()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::' +
    modo +
    "($a,$null,'CurrentUser'))"
  const tienda = process.env.CAPORA_TIENDA === '1'
  const ejecutable = tienda ? fileURLToPath(new URL('./CaporaProteccion.exe',import.meta.url)) : 'powershell.exe'
  const argumentos = tienda ? [modo] : ['-NoProfile', '-NonInteractive', '-Command', script]
  const r = spawnSync(ejecutable, argumentos, {
    windowsHide: true,
    input: Buffer.from(valor).toString('base64'),
    encoding: 'utf8',
    timeout: 8000,
  })
  if (r.status !== 0 || !r.stdout.trim()) throw Error('No se pudo usar la protección local de Windows')
  return Buffer.from(r.stdout.trim(), 'base64')
}

// Antes de verificar la serie solo mostramos si existe una preferencia local.
export function hayAccesoGuardado(modelo) {
  try {
    const file = join(process.env.LOCALAPPDATA, 'Capora Connect', modelo + '.lan')
    return statSync(file, {throwIfNoEntry:false})?.size > 0
  } catch { return false }
}

export function recordar(modelo, serie, codigo) {
  const dir = join(process.env.LOCALAPPDATA, 'Capora Connect')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, modelo + '.lan')
  if (codigo === null) {
    if (existsSync(file)) unlinkSync(file)
    return
  }
  if (codigo !== undefined) {
    if (typeof codigo !== 'string' || !/^[a-zA-Z0-9]{8}$/.test(codigo) || !serie) throw Error('Datos LAN inválidos')
    const valor = JSON.stringify({ serie, codigo })
    const cifrado = proteger(valor)
    const temporal = file + '.' + randomBytes(8).toString('hex') + '.tmp'
    try {
      writeFileSync(temporal, cifrado, { flag:'wx', mode:0o600, flush:true })
      // Verificar la lectura con DPAPI antes de sustituir una preferencia válida.
      if (proteger(readFileSync(temporal), true).toString() !== valor) throw Error('No se pudo verificar el acceso')
      renameSync(temporal, file)
    } finally {
      if (existsSync(temporal)) unlinkSync(temporal)
    }
    return
  }
  if (!existsSync(file)) return
  const buf = readFileSync(file)
  if (!buf.length) return
  const previo = JSON.parse(proteger(buf, true).toString())
  if (previo.serie === serie) return previo.codigo
}

export function enlace(
  modelo,
  {
    directorio = join(process.env.LOCALAPPDATA, 'Capora Connect'),
    sitio = process.env.CAPORA_URL || 'http://127.0.0.1:3275',
    enviar = fetch,
  } = {},
) {
  const url = new URL('/api/connect', sitio)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === '127.0.0.1')) throw Error('Se requiere HTTPS')
  mkdirSync(directorio, { recursive: true })
  const archivo = join(directorio, modelo + '.json')
  let datos = { pendientes: [], prev: {} },
    token,
    ocupado = false,
    aviso = '',
    revocado = false
  function guardar() {
    writeFileSync(archivo + '.tmp', JSON.stringify(datos))
    renameSync(archivo + '.tmp', archivo)
  }
  if (existsSync(archivo)) {
    datos = JSON.parse(readFileSync(archivo, 'utf8'))
    if (datos.cifrado && datos.url === url.href)
      token = proteger(Buffer.from(datos.cifrado, 'base64'), true).toString()
  }
  async function post(clave, codigo, lote) {
    return enviar(url, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clave, codigo, lote }),
      signal: AbortSignal.timeout(9000),
    })
  }
  async function sincronizar() {
    if (ocupado || !token || revocado || !datos.pendientes.length) return
    ocupado = true
    try {
      const lote = datos.pendientes.slice(0, 30)
      const r = await post(token, null, lote)
      if (r.status === 204) {
        datos.pendientes.splice(0, lote.length)
        aviso = ''
        guardar()
      } else {
        revocado = r.status === 403
        aviso = revocado
          ? 'Vínculo revocado. Quitá el vínculo local para usar otro código.'
          : 'Sin sincronizar. Reintentando…'
      }
    } catch {
      aviso = 'Sin conexión con Capora. Lecturas guardadas en esta PC.'
    } finally {
      ocupado = false
    }
  }
  return {
    async vincular(codigo, serie) {
      if (ocupado || token || !/^[a-f0-9]{32}$/.test(codigo) || !serie) return false
      ocupado = true
      try {
        const nuevo = randomBytes(32).toString('hex')
        const cifrado = proteger(nuevo).toString('base64')
        const r = await post(nuevo, codigo, [])
        if (r.status !== 204) return false
        token = nuevo
        datos = { cifrado, url: url.href, serie, prev: {}, pendientes: [] }
        guardar()
        revocado = false
        aviso = ''
        return true
      } finally {
        ocupado = false
      }
    },
    actualizar(d, serie) {
      if (!token || revocado || serie !== datos.serie) return
      const p = acumular(datos.prev, d)
      if (!p) return
      const antes = datos.prev
      const cambio = ['estado', 'trabajo', 'porcentaje', 'capa', 'minutos', 'capas', 'alerta'].some(
        (k) => p[k] !== antes[k],
      )
      if (!cambio && p.recibido - antes.recibido < 15000) return
      datos.prev = p
      const ultima = datos.pendientes.at(-1)
      if (
        ultima &&
        datos.pendientes.length > 30 &&
        ultima.trabajo === p.trabajo &&
        ultima.estado === p.estado &&
        ultima.alerta === p.alerta
      )
        datos.pendientes.pop()
      datos.pendientes.push(p)
      guardar()
    },
    sincronizar,
    estado(serie) {
      if (!token) return ''
      if (!serie) return 'Vínculo guardado · Esperando señal'
      if (serie !== datos.serie) return 'Cambió la impresora. Revisá el vínculo.'
      return aviso || 'Vinculada con Capora'
    },
    quitar() {
      if (ocupado) return false
      token = null
      datos = { pendientes: [], prev: {} }
      guardar()
      return true
    },
  }
}
