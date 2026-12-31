# Pixel de Meta y API de conversiones

## Despliegue

1. Revisar en Vercel que Production tenga `NEXT_PUBLIC_META_PIXEL_ID` y `META_CAPI_ACCESS_TOKEN` para el mismo conjunto de datos. El segundo es secreto. No enviarlo al navegador ni a los logs.
2. Con autorización, aplicar la migración `atribucion_meta` antes de publicar la aplicación. Verificar que solo el rol de servicio pueda ejecutar `public.atribuir_meta` entre los roles de la API.
3. Compilar y publicar. El Pixel se incluye si se configuró el ID público al compilar. CAPI requiere también el token, el entorno production y, para altas y pagos, la clave de servicio existente.
4. Probar con un navegador limpio. La portada y la calculadora ofrecen una opción dentro de la página y se pueden usar sin responder. Comprobar que el Pixel no se cargue y que no se envíen conversiones al ignorar o rechazar la opción. Permitir la medición y revisar la recepción, la deduplicación y los diagnósticos en el Administrador de eventos. Confirmar que el consentimiento se pueda retirar en el pie, Privacidad y Mi plan.

## Eventos con permiso

| Evento | Canal | Momento |
| --- | --- | --- |
| PageView | Pixel | Portada o calculadora pública |
| ViewContent | Pixel y servidor | Se ve la sección de planes o se abre la calculadora. Ambas vías usan el mismo identificador |
| CompleteRegistration | Servidor | Primer acceso con confirmación reciente del correo de una cuenta nueva |
| StartTrial | Servidor | En esa alta, si el taller comenzó una prueba |
| InitiateCheckout | Servidor | El titular obtiene el enlace validado de Mercado Pago |
| Subscribe | Servidor | Primera cuota acreditada del taller. Importe real del contrato en ARS |

El consentimiento corresponde al navegador. Abrir el enlace en otro dispositivo sin permiso puede dejar un alta sin atribuir. El Pixel se descarga al salir del sitio público. Las conversiones del taller usan rutas fijas y no incluyen el enlace mágico, los datos de clientes ni recetas.

El inicio de pago guarda el contexto de atribución por hasta 48 horas de vigencia. Al recibir la primera cuota, el backend reclama el envío por cinco minutos y elimina el contexto si Meta lo confirma. Si se interrumpe, el cron de conciliación puede reintentarlo con el mismo identificador. Ese cron también limpia filas vencidas. Las demás señales se envían en segundo plano sin reintento duradero. Las renovaciones y los cambios manuales de plan quedan fuera. Un reintegro posterior al envío no modifica retroactivamente los informes de Meta.

## Primera visita y atribución

La medición interna de Capora se mantiene separada de Meta. Para identificar una campaña, usar etiquetas cortas sin datos personales, por ejemplo `?utm_source=meta&utm_medium=paid_social&utm_campaign=catalogo&utm_content=video_a`. El panel de crecimiento usa estas etiquetas y la sesión del navegador. El rechazo de publicidad mantiene apagados Pixel y CAPI. Do Not Track y Global Privacy Control desactivan también las métricas del navegador de Capora.

Con permiso, Capora lee un único `fbclid` de una URL pública válida antes de iniciar el Pixel. Guarda el clic en `_fbc` por 90 días, respeta las mayúsculas y conserva la fecha si el identificador se repite. Un enlace sin clic mantiene la cookie vigente. No se crea un clic a partir de parámetros UTM.

Para Ver contenido, el navegador y el servidor usan el mismo ID. Si el Pixel aún no escribió `_fbp`, solo se difiere el aviso al servidor hasta 1,5 segundos o hasta salir de la página. Si la cookie sigue ausente, el evento sale sin ella. Al retirar el consentimiento se cancelan los avisos pendientes.

Para validar una campaña, revisar en Meta el detalle de Ver contenido y la deduplicación. Comparar la cobertura de `fbc` con tráfico desde anuncios, separado de visitas directas. Un registro, una prueba y un pago son eventos distintos. Confirmar que la primera cuota aparezca una sola vez, incluso después de la conciliación. No introducir identificadores de clic de prueba en producción.

## Pausa

Para retirar ambos canales, quitar las dos variables de Production y volver a compilar y desplegar. Revisar la limpieza de los intentos pendientes en la base si se desactiva la integración. Las tablas de atribución son independientes de la facturación y se pueden retirar después de revertir el código, previa revisión de los datos pendientes.
