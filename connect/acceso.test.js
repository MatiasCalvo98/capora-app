import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { recordar } from './enlace.js'

test('Windows guarda las dos series por separado, verifica DPAPI y conserva el acceso ante errores', {
  skip: process.platform !== 'win32'
}, async (t) => {
  const perfil = mkdtempSync(join(tmpdir(), 'capora-acceso-'))
  const dir = join(perfil, 'Capora Connect')
  const anterior = process.env.LOCALAPPDATA
  process.env.LOCALAPPDATA = perfil
  t.after(() => {
    process.env.LOCALAPPDATA = anterior
    if (existsSync(dir)) {
      for (const f of readdirSync(dir)) unlinkSync(join(dir,f))
      rmdirSync(dir)
    }
    rmdirSync(perfil)
  })
  const mem = join(dir,'N2S.lan')
  recordar('N1','030000000000001','mini1234')
  writeFileSync(mem,'')
  const serie = '039000000000002'
  assert.equal(recordar('N2S',serie),undefined)
  recordar('N2S',serie,'combo123')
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
  assert.equal(existsSync(mem),false)
  assert.equal(recordar('N1','030000000000001'),'mini1234')
})
