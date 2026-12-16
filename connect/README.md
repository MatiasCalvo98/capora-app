# Capora Connect · Prueba local

Monitorea una A1 mini y una A1 (con o sin AMS Lite) en la red de la PC.
Es una herramienta independiente de Next.js y Supabase. No se relacionan
impresiones con pedidos ni se modifican inventario, costos o estados del taller.

## Uso en Windows

1. Encendé ambas impresoras en la misma red privada IPv4 que la PC. Usá Node 22 o superior y Bambu Studio.
2. Desde la carpeta `connect`, ejecutá `npm ci --ignore-scripts` para instalar dependencias y `npm start` para iniciar el monitor.
3. Abrí [el panel local](http://127.0.0.1:3260). Si no llega un anuncio, escribí la IP que muestra la impresora. Comprobá la terminación de la serie.
4. En la pantalla de cada A1, abrí **Ajustes → Modo solo LAN** (suele estar en la página 3 de 4). Dejá el interruptor como está. Buscá **Código de acceso** (Access Code) e ingresá sus 8 caracteres en la tarjeta correspondiente. Según el firmware también puede aparecer en Red. [Referencia para la A1 mini](https://forum.bambulab.com/t/a1-mini-where-do-i-find-the-access-code/56991).
5. Conservá la PC encendida. Para finalizar, elegí **Desconectar** en cada tarjeta y cerrá el proceso con Ctrl+C en la consola donde arrancaste el servicio. Cerrar la pestaña no detiene el conector.

Para verificar solo detección y certificados usá `npm run buscar`. Para ejecutar las pruebas sin impresoras usá `npm test`.

## Funcionamiento y límites

- Se escuchan anuncios SSDP locales en UDP 2021 y 1990. La conexión MQTT usa TLS en 8883, con la CA del archivo `resources/cert/printer.cer` de Bambu Studio en Program Files. Si está en otra ubicación, indicá su ruta mediante `CAPORA_CA`. Nunca se desactiva la verificación del certificado. Además se comprueban el modelo y la serie.
- El panel se sirve en la interfaz de loopback. Está pensado para una PC de confianza y una sola persona. Otros procesos o usuarios de la misma PC podrían consultar el estado. No lo expongas a la red. No habilites logs de depuración de MQTT. Los códigos se conservan en memoria para la conexión, nunca se escriben en archivos de configuración.
- Se escucha el canal de reportes de cada serie y solo se solicita una instantánea de estado (`pushall`) al suscribirse. No hay acciones de impresión, control, cámara ni cambios de configuración.
- Se combinan reportes parciales. A los 45 segundos sin recibir datos se oculta el avance. Los avisos HMS se muestran por código y pueden ser informativos. Las alertas solo se ven en el panel abierto. No se detectan defectos visuales.
- El contador representa máquinas que reportan RUNNING. El porcentaje pertenece a la placa, no al pedido completo. Una máquina puede tardar en comunicar cambios. Si el acceso falla, revisá red, código y compatibilidad del firmware. Si cambia la IP después de detectarla, reiniciá el servicio para volver a buscar.
- Para validar con una impresión, compará porcentaje, minutos y capas con la pantalla de cada máquina. Verificá que el estado de la otra permanezca independiente. No hace falta provocar fallas para probar el manejo de errores.

## Referencias

[Monitoreo de terceros según Bambu Lab](https://blog.bambulab.com/firmware-update-introducing-new-authorization-control-system-2/) · [Protocolo LAN observado por la comunidad](https://github.com/sksat/bambu-rs/blob/main/docs/protocol.md) · [Sensores y avisos](https://docs.page/greghesp/ha-bambulab/entities)
