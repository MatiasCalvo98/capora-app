# Capora Connect · Sprint 5C

Monitorea una A1 mini y una A1 (con o sin AMS Lite) en la red de la PC.
Podés usar el monitor solo o vincular cada impresora con un taller de Capora.
Cada placa detectada se guarda sin exigir un pedido. Elegí su destino desde
Producción durante el trabajo o al terminarlo.

## Uso en Windows

1. Encendé las impresoras en la misma red privada IPv4 que la PC. Instalá Bambu Studio.
2. Desde **Producción → Connect**, descargá `Capora-Connect.exe` para Windows x64. Elegí **Probar sin instalar** para verificar que el monitor funciona en una carpeta temporal. Para usarlo, cerrá cualquier monitor anterior al terminar tus impresiones y elegí **Instalar y abrir**. Se instala para tu usuario y ofrece iniciar con Windows.
3. Abrí [el panel local](http://127.0.0.1:3260). Si no llega un anuncio, escribí la IP que muestra la impresora. Comprobá la terminación de la serie.
4. En la pantalla de cada A1, abrí **Ajustes → Modo solo LAN** (suele estar en la página 3 de 4). Dejá el interruptor como está. Buscá **Código de acceso** (Access Code) e ingresá sus 8 caracteres en la tarjeta correspondiente. Según el firmware también puede aparecer en Red. [Referencia para la A1 mini](https://forum.bambulab.com/t/a1-mini-where-do-i-find-the-access-code/56991).
5. En **Producción → Connect**, el dueño del taller genera un código de un solo uso para la impresora que ya creó en Ajustes. Pegalo dentro de los 10 minutos en **Vincular con Capora** en la misma máquina del panel local. Repetí con cada impresora.
6. Conservá la PC encendida. Cerrar la pestaña mantiene el monitor funcionando. Para volver al panel hacé doble clic en el ícono de la bandeja de Windows. Para detenerlo usá el menú del ícono y elegí **Salir de Connect**.

La compilación de prueba usa `http://127.0.0.1:3275` y necesita la preview funcionando en esa PC. El instalador de prueba carece de firma de distribución. Mantené activas las protecciones de Windows. La aplicación destino necesita la migración de producción y la ruta `/api/connect`.

### Privacidad, desconexión y desinstalación

- Las lecturas pendientes se guardan en `%LOCALAPPDATA%\Capora Connect` y se reintentan al volver la conexión. El identificador de serie se usa en la PC para reconocer el equipo. Se envían estados, avisos, capas, porcentajes y tiempos asociados a un identificador de placa. La IP, el código LAN, la serie y los archivos quedan en la PC.
- La credencial del vínculo se protege con DPAPI para tu usuario de Windows. Podés marcar **Recordar en esta PC** al conectar o elegirlo con la máquina en uso. Connect espera a que la impresora acepte el acceso y comprueba que Windows pueda volver a leer el archivo cifrado. La tarjeta muestra **Código LAN guardado en esta PC** al completar la verificación. Si el guardado falla, podés reintentar sin cortar la conexión.
- **Desconectar** cierra la sesión actual y conserva el código guardado para la próxima apertura. Para borrarlo usá **Olvidar código LAN** con la máquina conectada. El monitoreo en curso y el vínculo del taller continúan.
- Para cambiar de taller, esperá a que se sincronicen las lecturas, revocá en Capora y elegí **Quitar vínculo local** en el monitor. Esta última acción descarta las lecturas sin enviar. Las impresiones ya sincronizadas siguen en el historial.
- Para desinstalar, revocá los vínculos, detené el monitor y quitá sus accesos de Inicio y de `shell:startup` si activaste el arranque automático. Eliminá la carpeta `%LOCALAPPDATA%\Capora Connect` si también querés descartar todos sus datos locales.

### Desarrollo y distribución

Desde `connect` con Node 22 o superior, ejecutá `npm ci --ignore-scripts` y `npm start`. Podés elegir el origen con `CAPORA_URL` al iniciar desde consola. Para verificar detección y certificados usá `npm run buscar`. Para ejecutar las pruebas sin impresoras usá `npm test`.

1. En Windows x64 con .NET Framework 4.8, usá `./windows/Empaquetar.ps1`. Usa el Node instalado, el icono de Capora y las dependencias de la caché de npm. Si falta LICENSE al lado de node.exe, guardá el archivo oficial de la versión exacta en `build/LICENSE-vX.Y.Z.txt`. El ejecutable local se copia a la carpeta de descargas de desarrollo, fuera de Git.
2. El instalador recibe `--prueba` para automatizar la verificación. Crea el programa y los accesos en un perfil temporal, abre un servidor de prueba en 127.0.0.1:3266 sin descubrimiento ni sincronización, verifica ambas tarjetas y cierra el proceso. El resultado correcto es código de salida 0.
3. Para distribuir, generá otra compilación con `-Sitio` seguido del origen HTTPS de la aplicación. El destino se graba en `connect/destino.txt`. Revisá la firma, verificá el archivo, publicalo con autorización y configurá la URL HTTPS del ejecutable en `CAPORA_CONNECT_DESCARGA`. La versión local de desarrollo queda separada.

## Funcionamiento y límites

- La cancelación informada por la A1 con el [código 0300400C](https://forum.bambulab.com/t/poll-bambu-lab-please-provide-a-complete-list-of-error-codes/17232/7) se conserva aunque después se borre el código. Si el monitor solo vio la falla genérica, el taller puede corregirla desde Historial antes de registrar merma. Una interrupción sin código se muestra por separado.

- Se escuchan anuncios SSDP locales en UDP 2021 y 1990. La conexión MQTT usa TLS en 8883, con la CA del archivo `resources/cert/printer.cer` de Bambu Studio en Program Files. Si está en otra ubicación, indicá su ruta mediante `CAPORA_CA`. Nunca se desactiva la verificación del certificado. Además se comprueban el modelo y la serie.
- El panel se sirve en la interfaz de loopback. Está pensado para una PC de confianza y una sola persona. Otros procesos o usuarios de la misma PC podrían consultar el estado. No lo expongas a la red. No habilites logs de depuración de MQTT.
- Se escucha el canal de reportes de cada serie y solo se solicita una instantánea de estado (`pushall`) al suscribirse. No hay acciones de impresión, control, cámara ni cambios de configuración.
- Se combinan reportes parciales. A los 45 segundos sin recibir datos se oculta el avance local. Producción marca la pérdida de señal al minuto. Los avisos del navegador requieren permiso y mantener abierto el tablero de Producción. No se detectan defectos visuales.
- Connect y Producción usan el mismo [catálogo de avisos](../app/src/lib/avisos-bambu.mjs). Los mensajes conocidos se muestran en español y los desconocidos remiten a la pantalla de la impresora. Se conservan los códigos originales en la telemetría para poder interpretar avisos históricos. Las guías externas solo se abren por elección del usuario.
- El contador representa máquinas que reportan RUNNING. El porcentaje pertenece a la placa, no al pedido completo. Una máquina puede tardar en comunicar cambios. Si el acceso falla, revisá red, código y compatibilidad del firmware. Si cambia la IP después de detectarla, reiniciá el servicio para volver a buscar.
- Para validar con una impresión, compará porcentaje, minutos y capas con la pantalla de cada máquina. Verificá que el estado de la otra permanezca independiente. No hace falta provocar fallas para probar el manejo de errores.

## Referencias

El catálogo usa la [guía de boquilla y placa de Bambu Lab](https://wiki.bambulab.com/en/a1-mini/troubleshooting/hmscode/0300_1A00_0002_0001), el [índice de la A1](https://modelhandbook.com/maker/3d-printers/bambu-lab/a1/), los [avisos de filamento](https://onlyerrorcodes.com/3d-printers/bambu-lab/filament-runout/), los [mensajes del cabezal](https://spoolref.com/reference/bambu-toolhead/), el [índice de compatibilidad](https://www.goodprints3d.com/pages/bambu-lab-error-codes-other-messages) y la [lista de errores de la comunidad](https://forum.bambulab.com/t/poll-bambu-lab-please-provide-a-complete-list-of-error-codes/17232/7).

[Monitoreo de terceros según Bambu Lab](https://blog.bambulab.com/firmware-update-introducing-new-authorization-control-system-2/) · [Protocolo LAN observado por la comunidad](https://github.com/sksat/bambu-rs/blob/main/docs/protocol.md) · [Sensores y avisos](https://docs.page/greghesp/ha-bambulab/entities)
