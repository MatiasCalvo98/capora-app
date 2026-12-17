// Prueba sin red con el runtime y la protección DPAPI extraídos del MSIX.
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { recordar as escritorio } from '../enlace.js'

const carpeta = dirname(process.execPath)
const { recordar, enlace } = await import(pathToFileURL(join(carpeta, 'enlace.js')))
const perfil = mkdtempSync(join(tmpdir(), 'capora-msix-'))
const destino = join(perfil, 'Capora Connect')
const origen = join(perfil, 'anterior')
const serie = '030000000000001'
const combo = '039000000000002'
try {
  process.env.LOCALAPPDATA = origen
  delete process.env.CAPORA_TIENDA
  escritorio('N1', serie, 'mini1234')
  escritorio('N2S', combo, 'combo123')
  writeFileSync(join(origen, 'Capora Connect', 'N1.json'), '{"pendientes":[{}]}')
  execFileSync(process.argv[2], [join(origen, 'Capora Connect'), destino], {windowsHide:true})
  assert.equal(existsSync(join(destino, 'N1.json')), false)
  process.env.LOCALAPPDATA = perfil
  process.env.CAPORA_TIENDA = '1'
  process.env.PATH = perfil
  assert.equal(recordar('N1', serie), 'mini1234')
  assert.equal(recordar('N2S', combo), 'combo123')
  assert.equal(recordar('N1', combo), undefined)
  recordar('N1', serie, 'nueva123')
  assert.equal(readFileSync(join(destino, 'N1.lan')).includes('nueva123'), false)
  assert.equal(recordar('N1', serie), 'nueva123')
  recordar('N2S', combo, null)
  assert.equal(recordar('N2S', combo), undefined)
  const sitio = readFileSync(join(carpeta, 'destino.txt'), 'utf8')
  const lotes = []
  const abrir = () => enlace('N1', { sitio, enviar: async (url, req) => {
    assert.equal(url.href, sitio + '/api/connect')
    lotes.push(JSON.parse(req.body).lote)
    return { status:204 }
  } })
  const monitor = abrir()
  assert.equal(monitor.estado(serie), '')
  assert.ok(await monitor.vincular('b'.repeat(32), serie))
  monitor.actualizar({ estado:'Imprimiendo', porcentaje:48, recibido:1000 }, serie)
  await abrir().sincronizar()
  assert.equal(lotes[1][0].porcentaje, 48)
  console.log('MSIX OK: dos accesos de escritorio, cambio, olvido y reenvío tras reapertura sin PowerShell.')
} finally {
  for (const dir of [join(origen, 'Capora Connect'), destino]) {
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir)) unlinkSync(join(dir, f))
    rmdirSync(dir)
  }
  if (existsSync(origen)) rmdirSync(origen)
  rmdirSync(perfil)
}
