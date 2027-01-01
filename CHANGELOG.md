# Capora · Historial

## Sprint 10 · En vivo, en desarrollo

- Capora Admin muestra visitantes y talleres activos, zonas aproximadas, secciones, campañas y actividad reciente. Incluye pausa y sonido opcional para altas y pagos.
- El directorio distingue cuentas en línea, inactivas y desconectadas. Las lecturas requieren acceso administrativo con segundo factor.
- La presencia es temporal y separada del historial de Crecimiento. Se omiten las pestañas ocultas y los navegadores que indican DNT o GPC.
- Requiere [la migración de presencia](app/supabase/migrations/20270101184714_presencia_en_vivo.sql). Sin cambios en planes, precios ni cobros.

## Sprint 9.1 · Refuerzo de seguridad

- La consulta de membresía usa los permisos de quien la ejecuta. Las 25 políticas que dependen de ella se limitan a cuentas autenticadas. Se mantiene la comprobación de suspensiones.
- Los disparadores de altas, presupuestos, planes y activación de RLS quedan fuera de la ejecución directa por clientes. Se fija la ruta de búsqueda de las funciones de Capora.
- En Ajustes, las contraseñas nuevas requieren 15 caracteres y se rechazan patrones repetidos simples. Se mantienen el ingreso por enlace, las contraseñas existentes y la verificación en dos pasos del panel.

## Actualización del precio regular de Pro

- El precio regular para nuevas contrataciones pasa a $22.000 ARS al mes. Pro Founder mantiene $11.900 por mes durante seis meses y requiere otra autorización para continuar.
- La migración `precio_regular_pro` mantiene los importes históricos para conciliación y devoluciones. La portada, el simulador, Mi plan y los términos usan los mismos precios.

## Sprint 9 · Apertura comercial en desarrollo

- Contratación de Pro por titulares verificados, cupo fundador en la portada, vuelta a Maker y recontratación regular. El piloto interno conserva su historial fuera de las métricas comerciales.
- Guía del primer pedido, ayudas según el uso, preferencias de correo y avisos de prueba. Soporte por WhatsApp, condiciones y privacidad, recepción pública de solicitudes con comprobante y gestión en Admin.
- La [migración de apertura](app/supabase/APERTURA.md) requiere activación de operador. No está publicada.

## Sprint 8 · Lanzamiento de Pro en desarrollo

- Los avisos de Mercado Pago y la tarea diaria verifican pagos registrados aun después de cancelar la suscripción. Requiere la [migración de reintegros](app/supabase/SUSCRIPCIONES.md#reintegros-de-pagos-registrados) antes del despliegue.

- Piloto privado con acceso cerrado por defecto. El operador inicia la prueba de 14 días solo en el taller elegido. La portada y las altas conservan la beta gratuita. La apertura general sigue pendiente.
- Checkout restringido al titular confirmado y su taller en Vercel Production. Cerrar nuevas altas mantiene la cancelación y la revisión de pagos. Ver [configuración del piloto](app/supabase/SUSCRIPCIONES.md#piloto-privado-del-sprint-8).
- Oferta de $11.900 por mes durante seis cuotas, con cupo comprobado al reservar y nueva autorización para continuar a $15.900. Garantía de 7 días en contratos nuevos.
- Landing, simulador de margen, recordatorios en el taller, descarga de calendario y recuperación de pagos pendientes.
- Validación del enlace de Mercado Pago, reintento con la referencia original y seguimiento de pagos por anuncio en Capora Admin.
- Los avisos firmados de pago también buscan su cuota por identificador. Si la asociación es ambigua o el detalle no coincide, se conserva el plan sin acreditar.
- Respaldo de cuotas pendientes al abrir Mi plan y con una revisión diaria. Comparte los controles del webhook y la acreditación única por pago. Requiere `20261221135734_respaldo_cuotas.sql` y las [variables privadas de conciliación](app/supabase/SUSCRIPCIONES.md#respaldo-de-cuotas-sin-notificación).
- Requiere la migración `20261221135716_lanzamiento_pro.sql` y una prueba con credenciales del proveedor antes de publicar. El simulador de QA no se instala en producción.

## Sprint 7B · Crecimiento en Capora Admin

- Embudos de pieza, tienda y Connect. Activación semanal, tiempos al primer resultado y retención a 1, 7 y 30 días.
- Segmentos y oportunidades con acceso a las fichas del taller.
- Enlaces con etiquetas UTM, comparación de anuncios e inversión en pesos con historial de correcciones.

## Sprint 7A y medición del 7B · Capora Admin

- Capora Admin con verificación en dos pasos, resumen por período, directorios, fichas vinculadas, suscripciones e historial de operaciones.
- Acceso suspendido o reactivado por usuario y cortesías o extensiones por taller. Cada operación exige motivo y registra al responsable.
- Medición de campañas, uso de la calculadora y operaciones confirmadas. La proyección de la beta queda separada de los cobros.
- Límites de tráfico de métricas y consolidación diaria del detalle de más de 12 meses.
- [Migración, permisos y criterios de medición](app/supabase/ADMIN.md).

## Sprints 5B y 6A · Beta gratuita

Todos los talleres acceden a Pro sin iniciar el plazo de prueba. No se habilitan cobros. La página de planes y el simulador de margen reflejan el acceso gratuito.

### Sprint 6A · Tienda

- Panel de Tienda con fichas vinculadas al Catálogo, fotos optimizadas, avisos de costos y controles Maker y Pro.
- Enlace público por taller y por pieza, QR, búsqueda, variantes, promociones, carrito y mensajes de WhatsApp.
- Consultas con imagen privada y conversión a pedido con confirmación del taller. El pedido usa el precio acordado, la receta vigente y las reservas de inventario de Capora. Sin cobros automáticos.
- [Operación y pruebas de la tienda](app/supabase/TIENDA.md).

### Sprint 5B · Suscripciones

- Maker y prueba de Pro de 14 días preparados para la etapa comercial, uso por taller, beneficios de invitación y exportación del historial.
- Mi plan, solicitud de devolución, baja de renovación y simulador limitado al entorno de prueba. Adaptador de Mercado Pago desactivado por defecto.
- La portada simula el margen recuperado sin descontar cuotas durante la beta. El ejemplo de venta incluye Connect. La calculadora permite proyectar piezas y horas para alcanzar el objetivo mensual.
- En las altas sucesivas se reinician juntos los campos controlados, incluido el modelo de impresora con su consumo.

## Sprint 5C · Producción y Capora Connect

- El instalador de Windows para el sitio HTTPS se incluye en Capora y se descarga desde Producción → Connect. El botón informa que el archivo todavía no está firmado. Se pospone Microsoft Store.
- Paquete MSIX x64 de prueba con inicio opcional administrado por Windows, protección DPAPI nativa e importación voluntaria de accesos LAN. Pendiente de validación instalado y certificación de la Store.
- Se separaron los instaladores local, candidato HTTPS y firmado. El empaquetado permite firmar monitor e instalador con sello de tiempo y deja un archivo SHA-256. La firma pública aún está pendiente.
- Si una impresora está apagada al iniciar Windows, Connect muestra que espera señal y conserva el acceso guardado. Solo avisa de un cambio de impresora si verifica otra serie.
- Los avisos de las impresoras se explican en español en Connect, Producción, el historial y las notificaciones. Los reportes repetidos de una misma causa se agrupan.
- Connect confirma el guardado cifrado del código LAN por impresora. Se puede recordar u olvidar con la impresión en curso. Desconectar conserva el acceso guardado.
- Las cancelaciones de Bambu se distinguen de las fallas e interrupciones. El historial admite corrección manual, tasa de fallas y exclusión reversible de pruebas independientes.
- Descarga desde Producción → Connect de un instalador para Windows x64 con prueba temporal, inicio opcional con la sesión y acceso en la bandeja del sistema.
- Nuevo tablero con impresoras en vivo, avisos, planificación por tandas, calendario e historial. El inicio, los pedidos y Rentabilidad incorporan accesos o datos de producción.
- Cada impresión puede seguir independiente, clasificarse o vincularse a un pedido. Se distinguen consumo confirmado, merma, tiempo observado y costos estimados.
- Connect para Windows incorpora vinculación por máquina, credenciales protegidas, reintentos tras cortes y paquete local con arranque opcional.
- Migración `20261217130109_produccion_connect.sql` aplicada en Supabase. Se verificaron los permisos remotos y se probó el aislamiento con dos talleres locales.

## Sprint 5A · Primera cotización y alta del taller

- La portada pública muestra una venta de impresión 3D. Se pueden combinar una comisión, una rebaja y una reimpresión para ver la ganancia y el precio necesario para recuperarla.
- En `/cotizar` se puede cotizar sin cuenta a mano o con un 3MF laminado. Al elegir continuar se conserva la receta durante 24 horas en el mismo navegador. El archivo y los identificadores del taller quedan fuera del borrador. El precio simulado y la comisión son comparativos. El catálogo usa las tarifas y los canales del taller.
- Inicio ofrece retomar o descartar el borrador. La guía de `/empezar` usa las acciones existentes de taller, impresoras e insumos. La receta se confirma en la calculadora. Se separaron los formularios de edición y archivo del producto para que la ficha se pueda reabrir sin errores de hidratación.
- La portada y el simulador comparten un control de precio. El recorrido de un pedido muestra la seña, las reservas de material y el margen. Avanza automáticamente mientras está a la vista, se puede pausar y respeta la preferencia de reducir movimiento.
- Se corrigió la redirección de acceso para conservar el origen del navegador. Guardar desde la guía retira el borrador completado y respeta una receta distinta abierta en otra pestaña. Se incorporaron [métricas de adquisición](PRODUCT.md#medición-del-sprint-5a).
- Pasaron 81 pruebas, ESLint, TypeScript, compilación y Chrome en ambos temas. En PostgreSQL 17, Supabase Auth y PostgREST locales se probaron enlaces recibidos por SMTP local, dos talleres, reingreso, cancelación, descarte y guardado desde un 3MF sintético. Se verificó el PDF por $16.692 con seña de $8.346 y el rechazo de la descarga desde el otro taller. Sin migración nueva.

## Sprint 4 · Rentabilidad y canales de venta

- Calculadora y Catálogo comparan a igual precio o ganancia deseada. Ajustes incorpora financiación, envío, publicidad, otros cargos y tres tramos de precio por canal.
- Cada pedido compara costos previstos, pérdida por fallas, producción confirmada y gastos comerciales. Rentabilidad reúne resultados, cobros, saldos, gastos generales, gráficos y recomendaciones. Inicio enlaza la ganancia del mes.
- Pasaron 73 pruebas, ESLint, TypeScript y la compilación. PostgreSQL local en memoria verificó la migración, las tarifas históricas y permisos. Se comprobaron 13 pantallas en Día y Noche a 320, 390, 1.024 y 1.440 px, el PDF, los filtros y la reapertura de costos con datos de prueba.
- La [migración](app/supabase/migrations/20261216020029_rentabilidad_canales.sql) se aplicó en Supabase el 15 de diciembre de 2026, hora argentina. Se verificaron los recuentos y el aislamiento por taller de las dos tablas nuevas. La aplicación y reversión se probaron con datos del Sprint 3 en PostgreSQL 17 local. Se conservaron los importes, el stock y las condiciones del canal.
- Se corrigió la restricción de fecha de fin que impedía registrar gastos puntuales. Con dos cuentas de Supabase Auth y PostgREST locales se verificaron gastos, tarifas históricas, envíos simultáneos, generación de PDF y aislamiento entre talleres.

## Sprint 3 · Inventario y fallas

- Insumos admite stock inicial, mínimos, compras con precio opcional, ajustes con motivo e historial. Inicio muestra el valor de reposición, los faltantes, los gramos consumidos y la pérdida estimada del mes.
- Los presupuestos nuevos conservan materiales de la calculadora y del catálogo. Cada pedido reserva los insumos con seguimiento activo. El taller puede registrar una falla, corregir las cantidades al finalizar y liberar lo pendiente al cancelar.
- Pasaron 63 pruebas, ESLint y la compilación. Con dos conexiones a PostgreSQL 17 se comprobó que una falla repetida se descuenta una vez y que dos pedidos concurrentes no pueden agotar el mismo saldo físico.
- Dos cuentas locales de Supabase Auth con PostgREST y PostgreSQL 17 verificaron el aislamiento entre talleres, las reservas, el registro de fallas, el consumo, la entrega, los cobros y el PDF. Se probó la reversión de la migración dentro de una transacción local con datos anteriores.
- La [migración](app/supabase/migrations/20261215215337_inventario_fallas.sql) se aplicó en Supabase el 15 de diciembre de 2026. Se verificaron los recuentos y los permisos sobre las cuatro tablas de inventario y la tabla privada de reintentos.

## Sprint 2 · Pedidos, clientes y cobros

- Al aceptar un presupuesto se guarda una copia del acuerdo en un pedido único. Los presupuestos aceptados anteriormente también permiten crear su pedido.
- Pedidos muestra la producción por estado, entregas atrasadas, historial y saldos por cobrar. Inicio enlaza las próximas entregas. Clientes agrupa presupuestos, pedidos e importes por ficha.
- Se pueden registrar señas, pagos parciales y pagos completos, anular movimientos con motivo y revisar el dinero recibido al cancelar. El PDF y el pedido conservan los centavos.
- La [migración de pedidos](app/supabase/migrations/20261215205331_pedidos_clientes_cobros.sql) se aplicó en Supabase el 15 de diciembre de 2026. Se comprobaron los permisos, las políticas por taller y la conservación de los recuentos. Dos sesiones simultáneas de PostgreSQL 17 local verificaron la conversión única, el reintento de un cobro y el rechazo de un pago superior al saldo.
- Pasaron 53 pruebas de ocho archivos, ESLint y la compilación. Además de la preview en memoria se verificaron las rutas con dos cuentas en Supabase Auth, PostgREST y PostgreSQL 17 locales. Se comprobó el aislamiento entre talleres, la aceptación repetida, la seña, la entrega con saldo, el cobro final, la reapertura y el PDF.

## Sprint 1 · Cotización 3MF

- Se incorporaron una [guía para retomar el desarrollo](AGENTS.md), el [mapa técnico](ARCHITECTURE.md) y un [caso numérico de control](BUSINESS_RULES.md).
- Se documentaron el [producto](PRODUCT.md), las [prioridades](ROADMAP.md) y los [planes en evaluación](PLANS.md).
- Se incorporaron materiales por índice, selección de placas, revisión de datos incompletos, unidades por tanda, costos unitarios y simulación de volumen.
- Calculadora y catálogo comparten receta. Los extras, la tarifa eléctrica específica, la reserva y los precios se conservan al guardar. El presupuesto toma cantidad y canal, y mantiene las tasas históricas para nuevas cotizaciones.
- El guardado transaccional requiere [la migración de Sprint 1](app/supabase/migrations/20261215180816_cotizacion_3mf.sql), aplicada en Supabase el 15 de diciembre de 2026. Las funciones de guardado exigen sesión y membresía del taller. Se comprobó en PostgreSQL aislado la conservación de productos y presupuestos anteriores.
- La calculadora explica cómo exportar la placa en Bambu Studio si al guardar el proyecto faltan tiempo y gramos. El resumen conserva hasta tres decimales de peso.
- Pasaron 42 pruebas de siete archivos, ESLint y la compilación de Next. Se revisaron los componentes en Chrome con datos sintéticos a 320, 390 y 1440 px en ambos temas. Se verificaron un proyecto guardado y su placa exportada en la preview local, con el aviso en ambos temas a 390 y 1256 px. Queda la prueba autenticada en desarrollo.

## Base de la rama · a1d7c5d

La versión [a1d7c5d](https://github.com/MatiasCalvo98/capora-app/commit/a1d7c5d8b22b672379dbf8add3549a568c2f3eab) incluye presupuestos con PDF, estados y texto para WhatsApp, ajustes de contacto y marca propia para Pro.

Se ejecutaron 22 pruebas de cinco archivos en una copia aislada de los módulos de costos, análisis de producto, números, presupuestos y 3MF con Vitest 4.1.12. Quedan por comprobar la compilación completa, la interfaz y la persistencia en una base de desarrollo.
