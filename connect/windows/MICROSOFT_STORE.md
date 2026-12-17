# Capora Connect en Microsoft Store

Objetivo inicial para Windows 10 desde la compilación 19041 y Windows 11, en x64. El paquete de prueba tiene identidad provisional. La Store administra la instalación, las actualizaciones y la firma. No se debe distribuir el MSIX de prueba a clientes.

## Alta desde Argentina

1. Entrar desde [Microsoft Store Developer](https://storedeveloper.microsoft.com/) y usar el alta gratuita de empresa para la actividad comercial. Elegir Argentina como domicilio real. Si el flujo muestra un cargo o no permite el país, detener la inscripción y consultar a soporte antes de aceptar o pagar.
2. Preparar nombre legal, domicilio, teléfono, contacto de soporte y correo laboral del dominio de la empresa. Microsoft puede pedir constancia de titularidad del dominio. Para la verificación comercial admite D‑U‑N‑S o documentación oficial del negocio. La aceptación de cada documento argentino queda a criterio del revisor. El titular debe completar las verificaciones y aceptar el acuerdo. No guardar documentación personal en el repositorio. [Requisitos de la cuenta de empresa](https://learn.microsoft.com/en-us/windows/apps/publish/whats-new-company-developer).
3. Reservar **Capora Connect** en Apps y juegos de Partner Center. Copiar los campos de identidad del producto. Si el nombre no está disponible, revisar también el nombre visible del manifiesto antes de compilar. [Lista de preparación de Microsoft](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist).

## Compilar y validar

Desde la raíz, con Windows SDK x64, .NET Framework 4.8, Node x64, las dependencias de app y connect instaladas, los paquetes de npm de Connect en caché y Bambu Studio disponible. El generador usa el SVG de la app mediante sharp. El monitor se inicia en modo de prueba en 127.0.0.1:3266 sin detectar equipos ni sincronizar.

```powershell
$sitio = 'https://capora-app.vercel.app'
node --test connect/*.test.js
./connect/windows/Empaquetar.ps1 -Msix -Sitio $sitio
```

El resultado queda en `connect/build/msix-prueba`. El script ejecuta MakeAppx, extrae el paquete, compara los archivos, prueba el inicio manual y el automático con el parámetro de prueba y verifica cifrado, importación opcional y reenvío con datos ficticios. No registra la aplicación en Windows.

Para reconstruir la entrega con la identidad reservada y una versión superior a la publicada, usar los valores exactos de Partner Center. La cuarta parte de la versión se reserva a Microsoft y debe ser cero.

```powershell
$nombre = Read-Host 'Package/Identity/Name'
$editor = Read-Host 'Package/Identity/Publisher'
$visible = Read-Host 'Package/Properties/PublisherDisplayName'
./connect/windows/Empaquetar.ps1 -Msix -Sitio $sitio -Identidad $nombre -Editor $editor -NombreEditor $visible -VersionTienda 1.0.0.0
```

El resultado queda en `connect/build/msix-tienda` con su SHA-256. Revisar el resultado exitoso de la compilación antes de elegir el archivo. Esta variante no usa el parámetro de firma de la edición EXE.

## Pruebas pendientes con el paquete registrado

- En una PC de prueba o máquina virtual limpia, validar con un certificado de desarrollo solo para ese entorno o mediante una distribución privada de la Store. Mantener las protecciones de Windows. Ejecutar Windows App Certification Kit, verificar permisos, teclado y lector de pantalla.
- Abrir desde Inicio, verificar el panel en 127.0.0.1:3260 y la bandeja. Habilitar **Iniciar con Windows** desde la bandeja y volver a entrar a Windows. Debe iniciar en segundo plano. Comprobar que se respete la desactivación desde Configuración → Aplicaciones → Inicio.
- Si se viene de la edición EXE, esperar la sincronización, salir desde la bandeja y desactivar el acceso anterior de inicio automático. No abrir dos monitores al mismo tiempo. Aceptar o rechazar la copia local de los dos códigos LAN. Nunca importar los vínculos o lecturas de otra instalación. Crear el vínculo del taller por máquina. Si se olvidan los códigos en la Store, la versión anterior conserva su copia independiente.
- Probar ambas A1 en la misma red, incluso con una apagada al iniciar. Revisar descubrimiento UDP, IP manual, verificación TLS, telemetría MQTT, pausa, reanudación, cancelación, fin y recuperación sin conexión. Usar un taller de prueba en un origen HTTPS de desarrollo hasta que esté autorizado el pase a producción.
- Probar actualizar entre dos versiones con la misma identidad. Comprobar que se mantengan los datos de LocalState y el inicio elegido. Verificar la desinstalación y revocar el acceso en el taller. La Store no ofrece el botón del instalador EXE para probar antes de instalar.

## Borrador de ficha

**Capora Connect** requiere Bambu Studio en una PC Windows x64 y una Bambu Lab A1 mini o A1, incluida la Combo, en la misma red. Para sincronizar con el taller necesitás una cuenta de Capora y acceso a internet.

Seguí el avance de tus impresiones, las capas, el tiempo restante y los avisos de cada máquina. Dejá el monitor en la bandeja mientras trabajás. Desde Capora podés asociar una impresión a un pedido o registrarla como trabajo independiente.

El monitor es de solo lectura. Los códigos LAN se guardan cifrados en la PC si lo elegís. Los archivos de impresión, la IP local y la serie de la máquina permanecen en la PC.

## Notas para certificación y lanzamiento

- Justificar `runFullTrust` por el monitor Win32 con bandeja, su proceso Node incluido, protección DPAPI, descubrimiento local de impresoras y panel limitado a la interfaz de loopback. No necesita elevación, servicio de Windows ni controlador propio. El inicio automático es opcional.
- Incluir instrucciones de revisión, requisitos de hardware, una cuenta de prueba aislada para la integración y un recorrido demostrable sin acceso al taller real. Mantener las credenciales fuera de Git. [Notas de certificación](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/manage-submission-options).
- Completar idioma, clasificación por edades, categoría, mercados, imágenes reales sin datos de clientes, soporte y URL pública de privacidad. Describir tratamiento, retención y eliminación de lecturas, identificadores de trabajos, avisos y credenciales. [Políticas de la Store](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies).
- Con autorización, coordinar la migración y la API de Capora antes de habilitar el lanzamiento público. Mantener el lanzamiento manual durante la revisión. Reemplazar el enlace de descarga directa y su atributo download en Producción por un enlace a la ficha oficial cuando esté disponible.
