import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { anuncio, local, seguridad } from './red.js'
import { actualizar, resumen } from './estado.js'
import { leer } from './lector.js'

const mini = { modelo:'N1', serie:'030000000000001', ip:'192.168.20.21' }
const combo = { modelo:'N2S', serie:'039000000000002', ip:'192.168.20.22' }
const redes = [{address:'192.168.20.17', netmask:'255.255.255.0'}]
const mensaje = campos => ({ print:{command:'push_status', ...campos} })

test('A1 Combo: conserva la cancelación cuando el firmware borra el error y el porcentaje', () => {
  let d = actualizar(null,mensaje({gcode_state:'RUNNING',mc_percent:2,mc_remaining_time:49}))
  d = actualizar(d,mensaje({gcode_state:'FAILED',print_error:0x0300400c}))
  assert.equal(resumen(d).estado,'Cancelada')
  d = actualizar(d,mensaje({msg:0,gcode_state:'FAILED',print_error:0,mc_percent:0}))
  assert.equal(resumen(d).estado,'Cancelada')
  assert.equal(resumen(d).porcentaje,2)
  assert.equal(resumen(d).minutos,null)
  assert.equal(resumen(d).alerta,'')
  d = actualizar(d,mensaje({gcode_state:'RUNNING'}))
  assert.equal(resumen(actualizar(d,mensaje({gcode_state:'FAILED'}))).estado,'Falló la impresión')
})

test('los avisos HMS se conservan aunque la placa se cancele',()=>{
  const d=actualizar(null,mensaje({gcode_state:'FAILED',print_error:50348044,hms:[{attr:1,code:2}]}))
  assert.equal(resumen(d).estado,'Cancelada')
  assert.match(resumen(d).alerta,/HMS/)
})

test('SSDP solo acepta A1 del segmento privado de la PC y usa la IP de origen', () => {
  for (const d of [mini,combo]) {
    const texto = 'NOTIFY * HTTP/1.1\r\nDevModel.bambu.com: ' + d.modelo + '\r\nUSN: ' + d.serie + '\r\nLocation: 10.1.1.1'
    assert.deepEqual(anuncio(texto,d.ip,redes),d)
    assert.equal(anuncio(texto.replace(d.modelo,'P1'),d.ip,redes),undefined)
    assert.equal(anuncio(texto,'192.168.10.11',redes),undefined)
  }
  for (const host of ['127.0.0.1','192.168.20.17','localhost','::1','8.8.8.8','169.254.1.1']) assert.equal(local(host,redes),false)
})

test('TLS exige CA y vuelve a comprobar la serie de la impresora elegida', () => {
  const op = seguridad('ca',mini.modelo,mini.serie)
  assert.equal(op.rejectUnauthorized,true)
  assert.equal(op.checkServerIdentity('',{subject:{CN:mini.serie}}),undefined)
  for (const CN of [combo.serie,'030000000000099',null]) {
    assert.equal(op.checkServerIdentity('',{subject:{CN}}).code,'SERIE')
  }
})

test('los cambios parciales retienen los minutos y la capa, sin exponer archivos', () => {
  const d = actualizar(null,mensaje({msg:0,gcode_state:'RUNNING',mc_percent:34,layer_num:100,total_layer_num:200,mc_remaining_time:89,gcode_file:'privado'}),0)
  const cambio = actualizar(d,mensaje({msg:1,mc_percent:35}),2000)
  const r = resumen(cambio,2100)
  assert.equal(r.porcentaje,35)
  assert.equal(r.minutos,89)
  assert.equal(r.capa,100)
  assert.equal(r.capas,200)
  assert.equal(r.activo,true)
  assert.ok(!JSON.stringify(cambio).includes('privado'))
  assert.equal(actualizar(d,{info:{}},10000),d)
  assert.equal(resumen(cambio,50000).activo,false)
  assert.equal(resumen(cambio,50000).porcentaje,undefined)
})

test('la Combo puede anunciar duración y capas antes del primer porcentaje', () => {
  const inicio = actualizar(null,mensaje({gcode_state:'RUNNING',mc_remaining_time:50,total_layer_num:75}))
  const r = resumen(inicio)
  assert.equal(r.activo,true)
  assert.equal(r.minutos,50)
  assert.equal(r.capas,75)
  assert.equal(r.capa,undefined)
  assert.equal(r.porcentaje,undefined)
  const avance = resumen(actualizar(inicio,mensaje({mc_percent:1,layer_num:1})))
  assert.equal(avance.capas,75)
  assert.equal(avance.capa,1)
  assert.equal(avance.porcentaje,1)
})

test('cambia de placa, oculta porcentajes inválidos y admite cero', () => {
  const d = actualizar(null,mensaje({gcode_state:'FINISH',mc_percent:100,layer_num:240}))
  const otra = actualizar(d,mensaje({gcode_state:'PREPARE',mc_percent:0}))
  assert.equal(otra.porcentaje,0)
  assert.equal(otra.capa,undefined)
  assert.equal(actualizar(otra,mensaje({mc_percent:101})).porcentaje,null)
  assert.equal(resumen(actualizar(d,mensaje({gcode_state:'IDLE'}))).porcentaje,null)
})

test('distingue pausa, errores de impresión y avisos HMS, y los limpia', () => {
  const a = actualizar(null,mensaje({gcode_state:'PAUSE',print_error:0x0500c010,hms:[{attr:1,code:2}]}))
  assert.match(resumen(a).alerta,/pausada.*0500C010.*00000001-00000002/)
  const b = actualizar(a,mensaje({gcode_state:'RUNNING',print_error:0,hms:[]}))
  assert.equal(resumen(b).alerta,'')
  assert.match(resumen(actualizar(b,mensaje({gcode_state:'FAILED'}))).alerta,/falla/)
})

function simular(d,preferencia) {
  const bus = new EventEmitter()
  const envios = []
  const lector = leer(d,'prueba12','ca', opciones => {
    bus.options = opciones
    bus.end = () => bus.emit('close')
    bus.subscribe = (canal,opts,cb) => {
      assert.equal(canal,'device/' + d.serie + '/report')
      cb(null,[{qos:0}])
    }
    bus.publish = (canal,body) => envios.push([canal,JSON.parse(body)])
    return bus
  },preferencia)
  const informar = (equipo,estado) => bus.emit('message','device/'+equipo.serie+'/report',
    Buffer.from(JSON.stringify(mensaje({gcode_state:estado}))))
  return {bus,lector,envios,informar}
}

test('la Combo guarda únicamente una conexión aceptada y la conserva al desconectar',()=>{
  const escritos=[]
  const preferencia={guardar:true, persistir:(...args)=>escritos.push(args)}
  const rechazo=simular(combo,preferencia)
  rechazo.bus.emit('error',{code:5})
  assert.equal(escritos.length,0)
  const {bus,lector}=simular(combo,preferencia)
  assert.equal(lector.vista().acceso,'pendiente')
  bus.emit('connect')
  assert.equal(lector.vista().acceso,'guardado')
  bus.emit('close')
  bus.emit('connect')
  lector.cerrar()
  assert.deepEqual(escritos,[[combo.modelo,combo.serie,'prueba12']])
})

test('cambiar Recordar durante la impresión no altera el lector, la otra máquina ni el avance',()=>{
  const escritos=[]
  const preferencia={persistir:(...args)=>escritos.push(args)}
  const {bus,lector,informar,envios}=simular(combo,preferencia)
  const otra=simular(mini,{...preferencia,guardado:true})
  assert.equal(lector.cambiarAcceso(true),false)
  bus.emit('connect')
  informar(combo,'RUNNING')
  assert.equal(lector.vista().acceso,'temporal')
  assert.equal(lector.cambiarAcceso(true),true)
  assert.equal(lector.vista().acceso,'guardado')
  assert.equal(lector.vista().activo,true)
  assert.equal(lector.cambiarAcceso(false),true)
  assert.equal(lector.vista().acceso,'temporal')
  assert.equal(otra.lector.vista().acceso,'guardado')
  assert.deepEqual(escritos,[[combo.modelo,combo.serie,'prueba12'],[combo.modelo,combo.serie,null]])
  assert.equal(envios.length,1)
  assert.equal(lector.vista().activo,true)
  assert.ok(!JSON.stringify(lector.vista()).includes('prueba12'))
})

test('un fallo al guardar se informa y permite reintentar sin reconectar ni repetir el envío',()=>{
  let llamadas=0
  const {bus,lector,informar,envios}=simular(combo,{guardar:true,persistir:()=>{
    if (++llamadas===1)throw Error('prueba12')
  }})
  bus.emit('connect')
  informar(combo,'RUNNING')
  assert.equal(lector.vista().activo,true)
  assert.equal(lector.vista().acceso,'error')
  assert.ok(!JSON.stringify(lector.vista()).includes('prueba12'))
  assert.equal(lector.cambiarAcceso(true),true)
  assert.equal(lector.vista().acceso,'guardado')
  assert.equal(envios.length,1)
})

test('dos conexiones simultáneas aisladas, una única petición de estado por conexión', () => {
  const a = simular(mini), b = simular(combo)
  for (const s of [a,b]) s.bus.emit('connect')
  a.informar(mini,'RUNNING')
  b.informar(combo,'PAUSE')
  a.informar(combo,'FINISH')
  assert.equal(a.lector.vista().activo,true)
  assert.equal(b.lector.vista().estado,'En pausa')
  assert.deepEqual(a.envios,[['device/'+mini.serie+'/request',{pushing:{sequence_id:'0',command:'pushall'}}]])
  a.bus.emit('close')
  assert.equal(a.lector.vista().activo,false)
  assert.equal(a.lector.vista().estado,'Reconectando')
  a.bus.emit('connect')
  assert.equal(a.envios.length,2)
  assert.equal(a.lector.vista().estado,'Esperando lectura')
  a.lector.cerrar()
  assert.equal(a.bus.options.password,undefined)
  assert.equal(b.lector.vista().estado,'En pausa')
})

test('un corte de red después de validar permite recuperar la conexión, un rechazo la detiene', () => {
  const {lector,bus,informar,envios} = simular(mini)
  bus.emit('connect')
  informar(mini,'RUNNING')
  for(const code of ['ECONNRESET','EHOSTUNREACH']) {
    bus.emit('error',{code})
    bus.emit('close')
    assert.equal(lector.vista().estado,'Reconectando')
    assert.equal(lector.vista().activo,false)
    assert.equal(bus.options.reconnectPeriod,15000)
  }
  bus.emit('connect')
  informar(mini,'PAUSE')
  assert.equal(envios.length,2)
  assert.equal(lector.vista().estado,'En pausa')
  bus.emit('error',{code:5})
  assert.equal(bus.options.reconnectPeriod,0)
  assert.equal(bus.options.password,undefined)
})

test('un código rechazado detiene los intentos sin filtrar credenciales', () => {
  const {lector,bus,envios} = simular(mini)
  bus.emit('error',{code:5,message:'prueba12'})
  assert.equal(bus.options.password,undefined)
  assert.equal(bus.options.reconnectPeriod,0)
  assert.deepEqual(envios,[])
  assert.match(lector.vista().alerta,/rechazado/)
  assert.ok(!JSON.stringify(lector.vista()).includes('prueba12'))
})
