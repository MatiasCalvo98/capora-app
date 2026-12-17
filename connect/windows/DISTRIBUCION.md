# Capora Connect para Windows x64

La vía elegida para la publicación es [Microsoft Store mediante MSIX](MICROSOFT_STORE.md). Las instrucciones de firma comercial de esta página corresponden a la alternativa de descarga directa del EXE.

Ejecutá los comandos desde la raíz del repositorio. Requisitos de compilación en [Connect](../README.md). La instalación de prueba necesita Bambu Studio y el puerto local 3266 libre. El monitor que usa el taller puede seguir en el 3260.

## Preparar una versión

```powershell
node --test connect/*.test.js
$sitio = 'https://capora-app.vercel.app'
./connect/windows/Empaquetar.ps1 -Sitio $sitio
```

Este origen debe coincidir con el dominio que recibirá las lecturas en `/api/connect` sin redirecciones. El comando valida la firma del runtime de Node y ejecuta la prueba con un perfil temporal. No instala ni publica nada.

| Parámetros | Archivo bajo `connect/build` | Uso |
| --- | --- | --- |
| Sin parámetros | `Capora-Connect.exe` | Preview local en 3275. Solo este archivo se copia a la descarga de desarrollo. |
| `-Sitio` HTTPS | `candidato/Capora-Connect.exe` | Prueba sin firma. No distribuir. |
| `-Sitio` HTTPS y `-Huella` | `firmado/Capora-Connect.exe` | Entrega tras validar las dos firmas y la prueba temporal. |

## Firma Authenticode

1. Verificá con el proveedor la identidad que figurará como editor. Para [Certum Standard en la nube](https://certum.store/standard-code-signing-in-the-cloud.html), activá SimplySign Desktop con el certificado de firma de código del titular. Instalá SignTool del Windows SDK x64. Usá la sesión del titular y conservá la clave privada en el proveedor.
2. Seleccioná la huella del certificado vigente en el almacén personal del usuario de Windows. Confirmá que el editor es el correcto antes de autorizar las firmas.

```powershell
$huella = Read-Host 'Huella del certificado de firma de código'
./connect/windows/Empaquetar.ps1 -Sitio $sitio -Huella $huella
```

El script firma primero el monitor y después el instalador que lo contiene. Usa SHA-256 y el [sello de tiempo de Certum](https://files.certum.eu/documents/manual_en/CS-Code_Signing_in_the_Cloud_Signtool_jarsigner_signing.pdf). Verifica cada firma, su huella y el sello. Si falla, no uses una entrega anterior que haya quedado en la carpeta. No subas certificados privados ni credenciales al repositorio.

## Publicación con autorización

- Comprobá la firma y el hash del archivo recién generado. Subí el ejecutable firmado y su `.sha256` a una URL HTTPS versionada. Configurá `CAPORA_CONNECT_DESCARGA` en Vercel con la URL directa al ejecutable y compará el hash de la descarga con el original.
- Revisá el aislamiento entre talleres y aplicá la migración `20261216220535_produccion_connect.sql` antes de desplegar la app. Verificá la respuesta del sitio y la descarga desde Producción → Connect.
- Para actualizar la PC de prueba, esperá a que termine la impresión y se sincronicen las lecturas pendientes. Salí del monitor desde la bandeja y actualizá con el mismo usuario de Windows. Los códigos LAN se conservan. Generá un vínculo nuevo por máquina en el taller real. Las lecturas pendientes de la preview se descartan al guardar el vínculo nuevo.
- Verificá ambas máquinas, una impresión independiente y una asociada a un pedido. Si falla la distribución, retirale la URL de descarga al despliegue y conservá el instalador firmado anterior para volver a instalarlo.
