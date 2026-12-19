# Capora · Operación de suscripciones

## Entornos

La migración `20261219212300_lanzamiento_pro.sql` inicia 14 días de Pro para talleres en beta y altas nuevas. No modifica pruebas iniciadas, cortesías ni pagos. La garantía se fija en 7 días para contratos nuevos y conserva 30 días en los anteriores. La RPC pública `precio_nuevo` devuelve solo el importe para el próximo taller. El cupo se decide en la reserva transaccional.

En el entorno de prueba, verificar la migración antes de desplegar la rama. Las previews de Vercel bloquean el acceso a la facturación real. Para pruebas con Mercado Pago usar un servidor HTTPS aislado con base, usuarios y vendedor de prueba. No instalar el simulador allí. No migrar la beta pública hasta verificar los cobros y obtener autorización para el lanzamiento.

- **Desactivado**. Sin configuración, el servidor no abre un checkout y el webhook devuelve 404. La migración controla las cuotas independientemente del proveedor.
- **Simulador**. La preview requiere Supabase local en loopback, el usuario ficticio `preview-sprint5b@capora.example`, el [auxiliar exclusivo de QA](tests/preview_suscripciones.sql) en PostgreSQL local, `CAPORA_COBROS=simulador` y la contraseña local de esa cuenta en `CAPORA_CLAVE_PREVIEW` del proceso servidor. La variable no debe estar en el repositorio. El botón de ingreso inicia la sesión local. Reiniciar borra solo cuotas ficticias del simulador. No conectar las impresoras reales a la preview.
- **Mercado Pago**. Para validar, usar un proyecto aislado HTTPS y credenciales de prueba del vendedor. Configurar solo en el servidor `CAPORA_COBROS=mercadopago`, `CAPORA_SITIO`, `CAPORA_SERVICE_KEY`, `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET`. Mantener el secreto de servicio fuera de cualquier variable pública. El operador debe revisar los permisos y el impacto en los talleres antes de habilitar producción.

## Comprobación

1. Con 25 pedidos y $1.500 de margen adicional, comprobar $25.600 al mes y $283.200 en doce meses con oferta y renovación regular. En la calculadora, la meta de $1.500.000 requiere 221 piezas del ejemplo en venta directa y 305 con comisión.
2. Entrar a Mi plan, probar Maker, comprobar las restricciones en Rentabilidad y Calendario y volver a Pro. Probar los últimos dos días en Inicio, el calendario, el rechazo y el reintento, la garantía, la baja, la sexta cuota, la nueva autorización y la exportación. Reiniciar la prueba al terminar. Verificar que un usuario ajeno no pueda ver el estado de otro taller.
3. Confirmar que el 3MF completo cuenta al importarlo en el taller. Los archivos inválidos y los cambios entre placas del mismo proyecto no deben consumir más cupos. La lectura sigue en el navegador. El límite es de la herramienta autenticada y no impide procesar archivos por fuera de ella.
4. Validar con [suscripción pendiente](https://www.mercadopago.com.ar/developers/es/docs/subscriptions/integration-configuration/subscription-no-associated-plan/pending-payments) y [notificaciones del proveedor](https://www.mercadopago.com.ar/developers/es/docs/subscriptions/subscription-notifications). Configurar `/api/mercadopago` para `subscription_preapproval` y `subscription_authorized_payment`. El retorno del navegador no da acceso. Confirmar firma, importe, contrato, identificador y moneda del pago con el proveedor. Ensayar cobro rechazado, repetición, reintegro, pausa, cancelación y última cuota. En la [creación del contrato](https://www.mercadopago.com.ar/developers/es/reference/online-payments/subscriptions/create-preapproval/post) verificar el límite de seis cobros para la promoción, el importe y las fechas que devuelve el proveedor. Confirmar que la baja al sexto pago se complete antes del siguiente vencimiento. Conservar la referencia si la respuesta es incierta y conciliarla en el proveedor antes de liberar el cupo. Probar también el contrato regular sin límite promocional.
5. Desde una visita con UTM, confirmar la secuencia de cotización, alta, producto, presupuesto, pedido y pago. En Admin revisar altas, cuota, ingreso y conversión. Repetir el evento y verificar que no se duplique el importe. Comprobar que una devolución lo retire del anuncio.
6. Revisar las políticas con los asesores del proyecto de prueba. Confirmar una única renovación vigente, la subida de logos al almacenamiento privado, el cierre de una impresión anterior al vencimiento y el contrato de datos del webhook. No marcar el circuito de cobro como validado solo por pasar las pruebas con dobles.

## Operación interna

La administración se hace desde una sesión SQL de operador. La vista privada requiere los permisos de quien consulta. Para revisar un taller por su UUID, consultar `capora_privada.panel_planes`. El titular, plan, prueba, fin del mes abonado, renovación, cuotas y solicitud de garantía se muestran en una sola fila por titular. La gestión de identidades sigue en Supabase Auth. No compartir datos de clientes en reportes de soporte.

- Para buscar devoluciones pendientes, revisar `capora_privada.contratos` con `solicitud is not null` y las cuotas sin reintegro asociadas. Verificar el pago antes de procesar la devolución en el proveedor. La solicitud no transfiere fondos. Conciliar el evento recibido y comprobar la baja por separado.
- Las cortesías usan la operación privada `facturacion` con el UUID del taller, acción `cortesia` y `hasta` en ISO 8601 con zona. Retirar una cortesía no cancela cuotas del proveedor.
- El proceso `capora_privada.premiar()` acredita invitaciones elegibles una sola vez. Si pg_cron ya está instalado, la migración agenda una ejecución diaria. En caso contrario se ejecuta al confirmar pagos y conviene programar una ejecución diaria independiente. Las fechas de vencimiento se evalúan en cada consulta.
- Revisar intentos pendientes abandonados antes de liberar un lugar fundador. Confirmar la cancelación en Mercado Pago antes de modificar un contrato asociado. Para incidencias de notificación, conciliar por el identificador del pago y volver a procesar el evento verificado. No crear un nuevo cargo para reintentar una acreditación.

## Retorno a la versión anterior

En pruebas, detener nuevas autorizaciones, conservar las notificaciones y conciliar pagos abiertos. Antes de revertir código, revisar los disparadores de cupo y reservas, la política de logos y los contratos que sigan renovándose. Desactivar el checkout no cancela suscripciones ya autorizadas. Conservar los registros de pago e historial. No ejecutar una reversión destructiva sobre usuarios activos.
