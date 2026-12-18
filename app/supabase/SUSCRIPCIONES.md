# Capora · Operación de suscripciones

## Entornos

La migración de suscripciones sigue a Producción y se necesita antes de desplegar la aplicación. Durante la beta, el inicio de prueba queda en NULL para talleres nuevos y anteriores. Tienen Pro sin vencimiento, sin tarjeta y sin consumo de días de prueba. Pro permanente se conserva. La migración no modifica clientes, pedidos, precios de venta ni tokens de Connect.

El cierre comercial requiere una decisión separada. Una vez validados los pagos, preparar una migración transaccional que fije el valor por defecto de prueba en now() y actualice solo las filas donde prueba sea NULL. Recién entonces cambiar BETA_PRO en la aplicación y ajustar la oferta pública. No se crea ninguna suscripción de pago por terminar la beta.

- **Desactivado**. Sin configuración, el servidor no abre un checkout y el webhook devuelve 404. La migración controla las cuotas independientemente del proveedor.
- **Simulador**. La preview requiere Supabase local en loopback, el usuario ficticio `preview-sprint5b@capora.example`, el [auxiliar exclusivo de QA](tests/preview_suscripciones.sql) en PostgreSQL local, `CAPORA_COBROS=simulador` y la contraseña local de esa cuenta en `CAPORA_CLAVE_PREVIEW` del proceso servidor. La variable no debe estar en el repositorio. El botón de ingreso inicia la sesión local. Reiniciar borra solo cuotas ficticias del simulador. No conectar las impresoras reales a la preview.
- **Mercado Pago**. Para validar, usar un proyecto aislado HTTPS y credenciales de prueba del vendedor. Configurar solo en el servidor `CAPORA_COBROS=mercadopago`, `CAPORA_SITIO`, `CAPORA_SERVICE_KEY`, `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET`. Mantener el secreto de servicio fuera de cualquier variable pública. El operador debe revisar los permisos y el impacto en los talleres antes de habilitar producción.

## Comprobación

1. Durante la beta, 25 pedidos con $1.500 de margen adicional representan $37.500 mensuales sin descontar cuotas. La oferta comercial se ensaya por separado. En la calculadora, la meta de $1.500.000 requiere 221 piezas del ejemplo en venta directa y 305 con comisión.
2. Entrar a Mi plan, probar Maker, comprobar las restricciones en Rentabilidad y Calendario y volver a Pro. Probar la garantía, la baja y la exportación. Verificar que un usuario ajeno no pueda ver el estado de otro taller.
3. Confirmar que el 3MF completo cuenta al importarlo en el taller. Los archivos inválidos y los cambios entre placas del mismo proyecto no deben consumir más cupos. La lectura sigue en el navegador. El límite es de la herramienta autenticada y no impide procesar archivos por fuera de ella.
4. Validar con [suscripción pendiente](https://www.mercadopago.com.ar/developers/es/docs/subscriptions/integration-configuration/subscription-no-associated-plan/pending-payments) y [notificaciones del proveedor](https://www.mercadopago.com.ar/developers/es/docs/subscriptions/subscription-notifications). Configurar `/api/mercadopago` para `subscription_preapproval` y `subscription_authorized_payment`. El retorno del navegador no da acceso. Confirmar firma, importe, contrato, identificador y moneda del pago con el proveedor. Ensayar cobro rechazado, repetición, reintegro, pausa, cancelación y última cuota. Confirmar que la baja al sexto pago se complete antes del siguiente vencimiento.
5. Revisar las políticas con los asesores del proyecto de prueba. Confirmar una única renovación vigente, la subida de logos al almacenamiento privado, el cierre de una impresión anterior al vencimiento y el contrato de datos del webhook. No marcar el circuito de cobro como validado solo por pasar las pruebas con dobles.

## Operación interna

La administración se hace desde una sesión SQL de operador. La vista privada requiere los permisos de quien consulta. Para revisar un taller por su UUID, consultar `capora_privada.panel_planes`. El titular, plan, prueba, fin del mes abonado, renovación, cuotas y solicitud de garantía se muestran en una sola fila por titular. La gestión de identidades sigue en Supabase Auth. No compartir datos de clientes en reportes de soporte.

- Para buscar devoluciones pendientes, revisar `capora_privada.contratos` con `solicitud is not null` y las cuotas sin reintegro asociadas. Verificar el pago antes de procesar la devolución en el proveedor. La solicitud no transfiere fondos. Conciliar el evento recibido y comprobar la baja por separado.
- Las cortesías usan la operación privada `facturacion` con el UUID del taller, acción `cortesia` y `hasta` en ISO 8601 con zona. Retirar una cortesía no cancela cuotas del proveedor.
- El proceso `capora_privada.premiar()` acredita invitaciones elegibles una sola vez. Si pg_cron ya está instalado, la migración agenda una ejecución diaria. En caso contrario se ejecuta al confirmar pagos y conviene programar una ejecución diaria independiente. Las fechas de vencimiento se evalúan en cada consulta.
- Revisar intentos pendientes abandonados antes de liberar un lugar fundador. Confirmar la cancelación en Mercado Pago antes de modificar un contrato asociado. Para incidencias de notificación, conciliar por el identificador del pago y volver a procesar el evento verificado. No crear un nuevo cargo para reintentar una acreditación.

## Retorno a la versión anterior

En pruebas, detener nuevas autorizaciones, conservar las notificaciones y conciliar pagos abiertos. Antes de revertir código, revisar los disparadores de cupo y reservas, la política de logos y los contratos que sigan renovándose. Desactivar el checkout no cancela suscripciones ya autorizadas. Conservar los registros de pago e historial. No ejecutar una reversión destructiva sobre usuarios activos.
