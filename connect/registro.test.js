import test from 'node:test'
import assert from 'node:assert/strict'
import { acumular } from './registro.js'
const muestra = (estado, t, porcentaje = 10) => ({ estado, recibido: t * 1000, porcentaje })
test('un trabajo independiente sobrevive pausas y descarta muestras repetidas', () => {
  let s = acumular({}, muestra('Imprimiendo', 10))
  const id = s.trabajo
  assert.equal(acumular(s, muestra('Imprimiendo', 10)), null)
  s = acumular(s, muestra('En pausa', 30))
  s = acumular(s, muestra('Imprimiendo', 50))
  s = acumular(s, muestra('Finalizada', 80, 100))
  assert.equal(s.trabajo, id)
  assert.equal(s.segundos, 50)
  assert.equal(acumular(s, muestra('Finalizada', 90, 100)).trabajo, null)
  assert.notEqual(acumular(s, muestra('Imprimiendo', 100)).trabajo, id)
})
test('no inventa trabajos al arrancar en reposo ni tiempo durante un corte', () => {
  assert.equal(acumular({}, muestra('Finalizada', 1)).trabajo, null)
  const s = acumular({}, muestra('Imprimiendo', 10))
  assert.equal(acumular(s, muestra('Imprimiendo', 300)).segundos, 0)
  assert.equal(acumular(s, muestra('Disponible', 20)).estado, 'Interrumpida')
})
