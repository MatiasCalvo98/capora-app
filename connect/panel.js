import { avisosBambu } from './avisos-bambu.mjs'

const seccion = document.querySelector('section')
const aviso = document.querySelector('#aviso')
const total = document.querySelector('#total')
const tema = document.querySelector('#tema')
tema.onclick = () => {
  const dia = document.documentElement.dataset.theme === 'noche'
  document.documentElement.dataset.theme = dia ? 'dia' : 'noche'
  tema.textContent = dia ? 'Modo Noche' : 'Modo Día'
}
const tarjetas = new Map()
const headers = { 'X-Capora':'local', 'Content-Type':'application/json' }
const hora = ms => new Date(ms).toLocaleTimeString('es-AR',{hour12:false})
const enLinea = d => d.fase === 'monitor' && !!d.recibido && d.estado !== 'Fuera de línea'
const estadosAcceso = {
  guardado:'Código LAN guardado en esta PC',
  temporal:'Solo por esta sesión',
  pendiente:'Esperando la confirmación de la impresora…',
  error:'Windows no pudo guardar el código. La conexión sigue activa.',
  'error-olvidar':'Windows no pudo borrar el código. Volvé a intentar.'
}

function tarjeta(nombre, modelo) {
  const el = document.querySelector('template').content.firstElementChild.cloneNode(true)
  const q = selector => el.querySelector(selector)
  q('h2').textContent = nombre
  const input = q('input'), boton = q('form button'), form = q('form')
  const sinSenal = q('.sin-senal'), manual = q('.sin-senal details')
  const guardar = q('.guardar input'), recordar = q('.recordar')
  input.id = 'campo-' + modelo
  q('label').htmlFor = input.id
  q('.ayuda').id = 'ayuda-' + modelo
  let id, fase, ultimoAviso, ocupado = false, error = ''
  input.oninput = () => {
    input.setCustomValidity(fase === 'lista' && input.validity.patternMismatch
      ? 'Buscá los 8 caracteres de Código de acceso en Ajustes → Modo solo LAN. La serie y la IP no sirven como código.'
      : '')
  }
  async function enviar(ruta, campos = {}) {
    if (ocupado) return
    ocupado = true
    boton.disabled = true
    guardar.disabled = true
    recordar.disabled = true
    input.value = ''
    error = ''
    try {
      const r = await fetch(ruta,{method:'POST',headers,body:JSON.stringify({modelo,id,...campos})})
      if (!r.ok) error = r.status === 409 ? 'La conexión cambió. Volvé a intentar.' : ruta==='/vincular' ? 'Revisá el código temporal, la conexión con Capora y su vencimiento.' : ruta==='/recordar' ? 'No se pudo cambiar la preferencia.' : 'Revisá los datos ingresados y la red.'
    } catch { error = 'No se pudo contactar a Capora Connect.' }
    finally { ocupado = false; boton.disabled = false; guardar.disabled = false }
    refrescar()
  }
  form.onsubmit = e => {
    e.preventDefault()
    if (fase === 'lista') enviar('/conectar', {codigo:input.value.trim(),guardar:guardar.checked})
    if (fase === 'buscando') enviar('/verificar', {ip:input.value.trim()})
  }
  q('.salir').onclick = () => enviar('/desconectar')
  recordar.onclick = () => {
    const borrar = ['guardado','error-olvidar'].includes(q('.preferencia').dataset.acceso)
    if (!borrar || confirm('¿Olvidar el código LAN de esta impresora en esta PC? La conexión actual seguirá activa.')) {
      enviar('/recordar',{guardar:!borrar})
    }
  }
  q('.pareja').onsubmit = e => {
    e.preventDefault()
    const campo=q('.pareja input')
    enviar('/vincular',{codigo:campo.value.trim()})
    campo.value=''
  }
  q('.olvidar').onclick = () => {
    if(confirm('Se eliminarán el vínculo y las lecturas pendientes de esta PC. Revocá también el acceso en Capora.')) enviar('/olvidar')
  }
  seccion.append(el)
  return d => {
    const lista = d.fase === 'lista'
    const conocida = d.fase === 'buscando' && !!(d.accesoPendiente || d.enlace)
    if (conocida && sinSenal.hidden) {
      manual.open = false
      manual.append(form)
      sinSenal.hidden = false
    } else if (!conocida && !sinSenal.hidden) {
      sinSenal.after(form)
      sinSenal.hidden = true
    }
    if (fase !== d.fase || id !== d.id) {
      input.value = ''
      fase = d.fase
      id = d.id
      form.hidden = !lista && fase !== 'buscando'
      input.type = lista ? 'password' : 'text'
      input.placeholder = lista ? '8 caracteres' : 'Ej. 192.168.1.50'
      input.pattern = lista ? '[a-zA-Z0-9]{8}' : '[0-9.]{7,15}'
      if (lista) input.removeAttribute('maxlength')
      else input.maxLength = 15
      input.setCustomValidity('')
      q('.ayuda').hidden = !lista
      q('.guardar').hidden = !lista || typeof d.enlace !== 'string'
      if (lista) input.setAttribute('aria-describedby',q('.ayuda').id)
      else input.removeAttribute('aria-describedby')
      q('label').textContent = lista ? 'Código de acceso LAN' : 'IP local de la impresora'
      boton.textContent = lista ? 'Conectar' : 'Verificar'
    }
    q('.estado').textContent = d.estado || (lista ? 'Detectada' : fase === 'verificando' ? 'Verificando' : 'Buscando')
    q('.estado').classList.toggle('en-linea',enLinea(d))
    q('small').textContent = d.serie ? 'Serie ····' + d.serie + ' · Certificado verificado' : 'Esperando señal de la red local'
    if (conocida) {
      q('small').textContent = d.accesoPendiente ? estadosAcceso.guardado : 'Vínculo con Capora guardado'
      q('.sin-senal p').textContent = d.accesoPendiente
        ? 'Cuando la enciendas en la misma red, Connect va a reconectarla automáticamente.'
        : 'Encendela en la misma red. Si guardaste el código LAN, se reconecta sola.'
    }
    q('.lectura').hidden = fase !== 'monitor'
    const acceso = d.acceso
    const guardado = acceso==='guardado' || acceso==='error-olvidar'
    q('.preferencia').hidden = !Object.hasOwn(estadosAcceso,acceso)
    q('.preferencia').dataset.acceso = acceso||''
    q('.preferencia span').textContent = estadosAcceso[acceso]||''
    recordar.textContent = guardado ? 'Olvidar código LAN' : 'Recordar en esta PC'
    recordar.hidden = acceso==='pendiente'
    recordar.disabled = ocupado || !d.conectado
    if (fase==='monitor' && acceso) guardar.checked = guardado || acceso==='pendiente'
    // Una sesión del monitor anterior puede continuar hasta que termine la placa.
    q('.lectura details').hidden = typeof d.enlace !== 'string'
    q('.sincronizacion').textContent=d.enlace||'El estado y los tiempos se enviarán al taller que elijas.'
    q('.olvidar').hidden=!d.enlace
    q('.pareja').hidden=!!d.enlace
    const libre = d.estado === 'Disponible' || d.estado === 'Cancelada'
    q('.lectura .reposo b').textContent=d.estado==='Cancelada'?'Impresión cancelada':'Conectada'
    const espera = d.activo && d.porcentaje == null
    q('.lectura .reposo').hidden = !libre
    q('.avance').hidden = libre || (!espera && d.porcentaje == null && d.minutos == null && !d.capas)
    q('.espera').hidden = !espera
    q('.avance strong').textContent = d.porcentaje == null ? '' : d.porcentaje + ' %'
    q('progress').hidden = d.porcentaje == null
    q('progress').value = d.porcentaje ?? 0
    q('.tiempo').textContent = d.minutos == null || d.estado === 'Finalizada' ? '' :
      'Restan ' + (d.minutos >= 60 ? Math.floor(d.minutos/60) + ' h ' : '') + d.minutos%60 + ' min'
    q('.capa').textContent = !d.capas ? '' : d.capa == null
      ? d.capas + (d.capas === 1 ? ' capa en total' : ' capas en total')
      : 'Capa ' + d.capa + ' de ' + d.capas
    q('.lectura small').textContent = d.recibido ? 'Lectura · ' + hora(d.recibido) : 'Sin lectura reciente'
    const texto = [error,d.alerta].filter(Boolean).join(' · ')
    if (ultimoAviso !== texto) {
      ultimoAviso = texto
      const mensajes = avisosBambu(texto)
      const bloque = q('.error')
      bloque.hidden = !mensajes.length
      bloque.replaceChildren()
      for (const {titulo,detalle,guia} of mensajes) {
        const encabezado = document.createElement('strong')
        encabezado.textContent = titulo
        bloque.append(encabezado)
        if (detalle) bloque.append(document.createTextNode(detalle))
        if (guia) {
          const link = document.createElement('a')
          link.href = guia
          link.target = '_blank'
          link.rel = 'noreferrer'
          link.textContent = 'Ver guía de Bambu Lab ↗'
          bloque.append(link)
        }
      }
    }
  }
}
let leyendo = false
async function refrescar() {
  if (leyendo) return
  leyendo = true
  try {
    const r = await fetch('/estado',{headers,signal:AbortSignal.timeout(4000)})
    const datos = await r.json()
    if (!r.ok) throw new Error()
    aviso.hidden = true
    seccion.hidden = false
    if(datos.some(d=>d.fase==='monitor' && typeof d.acceso!=='string')){
      document.querySelector('footer').textContent='La nueva opción de guardado estará disponible cuando vuelvas a abrir Connect desde Inicio. Esperá a que terminen las impresiones antes de salir del monitor.'
    }
    total.textContent = datos.filter(enLinea).length + ' de ' + datos.length + ' conectadas · ' +
      datos.filter(d=>d.activo).length + ' imprimiendo'
    for (const d of datos) {
      if (!tarjetas.has(d.modelo)) tarjetas.set(d.modelo,tarjeta(d.nombre,d.modelo))
      tarjetas.get(d.modelo)(d)
    }
  } catch {
    aviso.hidden = false
    seccion.hidden = true
    aviso.textContent = 'No hay conexión con el servidor local. Reintentando…'
    total.textContent = 'Sin información actualizada'
  } finally { leyendo = false }
}
refrescar()
setInterval(refrescar,2000)
