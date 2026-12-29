# Pixel de Meta y API de conversiones

## Despliegue

1. Revisar en Vercel que Production tenga `NEXT_PUBLIC_META_PIXEL_ID` y `META_CAPI_ACCESS_TOKEN` para el mismo conjunto de datos. El segundo es secreto. No enviarlo al navegador ni a los logs.
2. Con autorización, aplicar la migración `atribucion_meta` antes de publicar la aplicación. Verificar que solo el rol de servicio pueda ejecutar `public.atribuir_meta` entre los roles de la API.
3. Compilar y publicar. El Pixel se incluye si se configuró el ID público al compilar. CAPI requiere también el token, el entorno production y, para altas y pagos, la clave de servicio existente.
4. Probar en el Administrador de eventos con un navegador limpio. Verificar que el Pixel no se cargue al rechazar. Aceptar desde Cookies y comprobar la recepción, la deduplicación y los diagnósticos. Confirmar que el consentimiento se pueda retirar en Privacidad y Mi plan.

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

## Pausa

Para retirar ambos canales, quitar las dos variables de Production y volver a compilar y desplegar. Revisar la limpieza de los intentos pendientes en la base si se desactiva la integración. Las tablas de atribución son independientes de la facturación y se pueden retirar después de revertir el código, previa revisión de los datos pendientes.
