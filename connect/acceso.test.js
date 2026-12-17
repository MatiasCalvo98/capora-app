import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { enlace, hayAccesoGuardado, recordar } from './enlace.js'

test('al reabrir sin señal se conserva el vínculo hasta conocer la serie', {
  skip: process.platform !== 'win32'
}, async (t) => {
  const directorio = mkdtempSync(join(tmpdir(), 'capora-espera-'))
  t.after(() => {
    for (const f of readdirSync(directorio)) unlinkSync(join(directorio,f))
    rmdirSync(directorio)
  })
  const abrir = () => enlace('N1',{directorio, enviar:async () => ({status:204})})
  const serie = '030000000000001'
  assert.equal(abrir().estado(), '')
  assert.ok(await abrir().vincular('a'.repeat(32), serie))
  const reabierto = abrir()
  assert.match(reabierto.estado(), /Esperando señal/)
  assert.equal(reabierto.estado(serie), 'Vinculada con Capora')
  assert.match(reabierto.estado('030000000000002'), /Cambió la impresora/)
})

function perfilTemporal(t) {
  const perfil = mkdtempSync(join(tmpdir(), 'capora-acceso-'))
  const dir = join(perfil, 'Capora Connect')
  const anterior = process.env.LOCALAPPDATA
  process.env.LOCALAPPDATA = perfil
  t.after(() => {
    if (anterior === undefined) delete process.env.LOCALAPPDATA
    else process.env.LOCALAPPDATA = anterior
    if (existsSync(dir)) {
      for (const f of readdirSync(dir)) unlinkSync(join(dir,f))
      rmdirSync(dir)
    }
    rmdirSync(perfil)
  })
  return {perfil,dir}
}

test('el cambio de preview a HTTPS conserva los accesos LAN y exige un vínculo nuevo sin enviar lecturas de prueba', {
  skip: process.platform !== 'win32'
}, async (t) => {
  perfilTemporal(t)
  const serie = '030000000000001'
  const combo = '039000000000002'
  recordar('N1',serie,'mini1234')
  recordar('N2S',combo,'combo123')
  const enviados = []
  const abrir = sitio => enlace('N1',{sitio, enviar:async (url,req) => {
    enviados.push({origen:url.origin,...JSON.parse(req.body)})
    return {status:204}
  }})
  const local = abrir('http://127.0.0.1:3275')
  assert.ok(await local.vincular('a'.repeat(32),serie))
  local.actualizar({estado:'Imprimiendo',recibido:1000,porcentaje:30},serie)
  const sitio = 'https://capora.example'
  const nuevo = abrir(sitio)
  assert.equal(nuevo.estado(serie),'')
  await nuevo.sincronizar()
  assert.equal(enviados.length,1)
  assert.ok(await nuevo.vincular('b'.repeat(32),serie))
  assert.notEqual(enviados[0].clave,enviados[1].clave)
  assert.equal(enviados[1].origen,sitio)
  assert.deepEqual(enviados[1].lote,[])
  const reinicio = abrir(sitio)
  assert.equal(reinicio.estado(serie),'Vinculada con Capora')
  reinicio.actualizar({estado:'Disponible',recibido:2000},serie)
  await reinicio.sincronizar()
  assert.equal(enviados.length,3)
  assert.deepEqual(enviados[2].lote.map(d=>d.estado),['Disponible'])
  assert.equal(recordar('N1',serie),'mini1234')
  assert.equal(recordar('N2S',combo),'combo123')
})

test('Windows guarda las dos series por separado, verifica DPAPI y conserva el acceso ante errores', {
  skip: process.platform !== 'win32'
}, async (t) => {
  const {perfil,dir} = perfilTemporal(t)
  const mem = join(dir,'N2S.lan')
  recordar('N1','030000000000001','mini1234')
  writeFileSync(mem,'')
  assert.equal(hayAccesoGuardado('N1'),true)
  assert.equal(hayAccesoGuardado('N2S'),false)
  const serie = '039000000000002'
  assert.equal(recordar('N2S',serie),undefined)
  recordar('N2S',serie,'combo123')
  assert.equal(hayAccesoGuardado('N2S'),true)
  const cifrado = readFileSync(mem)
  assert.ok(cifrado.length>0)
  assert.equal(cifrado.includes('combo123'),false)
  assert.equal(cifrado.includes(serie),false)
  assert.equal(recordar('N2S',serie),'combo123')
  assert.equal(recordar('N2S','039000000000003'),undefined)
  assert.throws(()=>recordar('N2S',serie,''))
  const path = process.env.PATH
  try {
    process.env.PATH = perfil
    assert.throws(()=>recordar('N2S',serie,'prueba23'),/protección local/)
  } finally { process.env.PATH=path }
  assert.deepEqual(readFileSync(mem),cifrado)
  recordar('N2S',serie,null)
  assert.equal(hayAccesoGuardado('N2S'),false)
  assert.equal(hayAccesoGuardado('N1'),true)
  assert.equal(existsSync(mem),false)
  assert.equal(recordar('N1','030000000000001'),'mini1234')
})
