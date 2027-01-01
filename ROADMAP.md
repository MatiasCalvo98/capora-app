# Capora · Prioridades de desarrollo

## Sprint 10 · Administración en vivo

En la rama de desarrollo se puede [probar la presencia](app/supabase/ADMIN.md#en-vivo) con visitantes, talleres, campañas, mapa aproximado y avisos opcionales de altas y pagos. Antes de publicarlo quedan la revisión de la preview, la autorización para migrar y la verificación con tráfico real. Se conserva el plan gratuito de Supabase.

## Sprint 9 · Apertura comercial en desarrollo

La [guía de operación](app/supabase/APERTURA.md) separa la preparación de la base, el comienzo de la prueba y la autorización para vender. En la rama se prueban ambas tarifas, las cortesías, la guía interactiva, los avisos y la atención de bajas. Quedan para el lanzamiento los datos públicos definitivos, la revisión legal y fiscal, el remitente y el pase explícito a producción.

## Sprint 8 · De prueba a suscripción

En el [piloto privado](app/supabase/SUSCRIPCIONES.md#piloto-privado-del-sprint-8) solo un titular y su taller pueden contratar. Antes de abrir el resto de los talleres, verificar la acreditación real, la baja y el reintegro. La migración del piloto mantiene la beta gratuita.

El [plan de lanzamiento](PLANS.md) incluye prueba Pro de 14 días, oferta para los primeros 100 talleres, retorno a Maker y recuperación desde Mi plan. En Admin, seguir el recorrido por anuncio hasta el primer pago y distinguir ingresos de pruebas y cortesías.

Antes de publicar, validar [Mercado Pago y la migración](app/supabase/SUSCRIPCIONES.md) en un entorno de prueba aislado con HTTPS. El simulador no autoriza un pase a producción.

## Sprint 7B · Crecimiento

[Capora Admin](app/supabase/ADMIN.md#crecimiento--sprint-7b) incorpora conversión por recorrido, retención por semana de alta, segmentos de talleres, inversión y variantes de anuncios, y oportunidades comerciales. La inversión se carga a mano y las alertas se consultan en el panel. La medición por anuncio comienza con el 7B. Para revisar la retención a 30 días, elegir la vista de 90 días y esperar a que los primeros talleres completen el período.

## Sprint 7A · Capora Admin y medición del 7B

El [panel privado](app/supabase/ADMIN.md) permite consultar usuarios, talleres, suscripciones, actividad y auditoría. Los permisos de plataforma se conceden por separado de los del taller. El lanzamiento comercial se trata en el Sprint 8.

En cada despliegue verificar el acceso del operador con su autenticador, la denegación con una cuenta normal y la tarea de consolidación. El análisis de cohortes y retención del 7B queda para cuando haya actividad suficiente.

## Sprint 6A · Tienda del taller

Lanzamiento conjunto con 5B. Aplicar primero la migración de suscripciones y luego la de tienda. Durante la beta todos los talleres tienen Pro gratuito sin consumir la prueba de 14 días.

1. En Tienda, guardar el perfil, elegir el enlace y publicar las fichas desde el catálogo. Comprobar una foto, una oferta vencida, una pieza agotada y otra sin precio.
2. Abrir el enlace sin sesión, filtrar, armar el carrito, revisar el mensaje de WhatsApp y enviar una consulta al taller. Probar también un encargo a medida con foto.
3. Revisar la bandeja, el precio por variante y la receta antes de confirmar. Verificar el pedido, la reserva, el saldo y las estadísticas. Volver a Maker y comprobar los límites.
4. Antes de publicar, probar los permisos con dos talleres en un entorno remoto aislado, controlar volumen de imágenes y abuso de formularios, validar el dominio para los QR y ensayar con el WhatsApp comercial del taller.

El seguimiento privado del comprador queda para 6B. Los pagos del comprador y los archivos de impresión quedan fuera de 6A.

## Sprint 5B · Suscripciones y adquisición

En desarrollo en `codex/sprint-5-suscripciones`. Ver [oferta de la preview](PLANS.md) y [operación](app/supabase/SUSCRIPCIONES.md).

1. Probar el escenario de la portada con y sin precio fundador. Revisar ganancia por hora, comisión y capacidad para alcanzar una meta desde la calculadora pública.
2. Entrar al taller de prueba, abrir Mi plan, pasar por Maker, simular Pro, solicitar devolución, cancelar y reiniciar la prueba. Verificar la descarga JSON, los permisos y el historial al bajar de plan.
3. Antes de activar la etapa comercial, verificar los cobros y las notificaciones con credenciales de prueba en un entorno aislado. Confirmar cron, solicitudes de reintegro y cierre de los seis meses. Acordar los precios finales.
4. Antes de la primera campaña, consultar los [competidores y las búsquedas de Meta](COMPETENCIA.md). Comparar mensajes con el mismo público y medir primeras cotizaciones y recetas guardadas.

## Sprint 5C · Producción y Capora Connect

Implementado y probado en desarrollo en `codex/sprint-5-suscripciones`. La [migración](app/supabase/migrations/20261217130109_produccion_connect.sql) se aplicó en Supabase y se verificaron los permisos por taller. El Sprint 5B sigue separado.

1. Conectar una A1 mini y una A1 con [Connect para Windows](connect/README.md). Validar certificado, asociación por código temporal, recuperación de lecturas y revocación.
2. Seguir una placa sin pedido desde el laminador. Verificar pausa, reanudación, fin y clasificación posterior. Revisar la actividad y los avisos con el tablero abierto.
3. Programar tandas, cambiar prioridad y máquina, contrastar entrega y disponibilidad en Calendario. Asociar la placa al pedido y comprobar su avance por unidades.
4. Confirmar por separado los consumos independientes y la merma. Verificar el historial por destino y los costos observados. Probar los dos temas en celular y escritorio.
5. Verificado en desarrollo el cierre por cancelación, la exclusión reversible, la descarga del ejecutable y el inicio del monitor desde un perfil de prueba. La [regresión SQL](app/supabase/tests/cancelaciones.sql) se ejecuta dentro de una transacción que se revierte.
6. Se verificaron el inicio automático de Windows, la reconexión de ambas máquinas y el candidato HTTPS en un perfil temporal. El cambio de entorno conserva los códigos LAN y requiere renovar cada vínculo con el taller.
7. Se eligió [descarga directa del EXE](connect/windows/DISTRIBUCION.md) desde Producción → Connect. Por ahora el instalador se entrega sin firma digital y la app lo informa. [Microsoft Store](connect/windows/MICROSOFT_STORE.md) queda para más adelante. Después del despliegue, validar la descarga y el flujo en el taller real.

## Sprint 5 · Adquisición y suscripciones

Rama `codex/sprint-5-suscripciones`. La etapa 5A pasó las pruebas locales con Supabase Auth, PostgreSQL y PostgREST. No requiere migraciones.

1. Revisar la portada en Día y Noche. Con las tres opciones del ejemplo activas, una venta de lista de $12.500 deja una pérdida de $77,50. Para conservar la ganancia original de $6.800, el precio mínimo de lista en pesos enteros es $21.491.
2. Cotizar sin registro, continuar en el mismo navegador y configurar el taller. Comparar el costo por unidad antes y después de guardar con las mismas tarifas. Verificar el descarte y el vencimiento del borrador.
3. Se verificó el alta y el regreso al mismo taller con enlaces de correo capturados localmente. Consultar [métricas de adquisición](PRODUCT.md#medición-del-sprint-5a) y comprobar Vercel antes de publicar.
4. Para 5B, validar [planes](PLANS.md), precios, prueba, límites, cobros y conservación del historial. La portada presenta Maker como gratuito y Pro como próximo. No se activaron pagos ni límites nuevos.
5. Antes de la primera campaña paga, revisar la [lista de competidores en la Biblioteca de anuncios de Meta](COMPETENCIA.md#investigación-pendiente-en-meta), registrar ejemplos y elegir qué mensaje probar con una demostración propia.

## Sprint 4 · Rentabilidad y canales de venta

Rama `codex/sprint-4-rentabilidad`. Implementación y verificaciones locales completas. La [migración](app/supabase/migrations/20261216020029_rentabilidad_canales.sql) se aplicó en Supabase y se verificaron los permisos de las dos tablas nuevas.

1. Probar cálculos de cargos, descuentos, tramos, fechas, gastos, materiales y fallas.
2. Conservar las condiciones del canal y la reserva al cotizar. Registrar tiempos, materiales y tarifas al confirmar los costos.
3. Configurar financiación, publicidad, envío, otros cargos y tramos. Comparar canales en Calculadora y Catálogo a igual precio o a igual ganancia.
4. Abrir un pedido y comparar lo previsto con el resultado. Corregir importes, guardar y volver a abrir.
5. Registrar gastos puntuales o mensuales, terminar una serie y anular cargas erróneas.
6. Filtrar Rentabilidad por fechas, distinguir entregas de cobros y revisar los casos de bajo margen o fallas sobre la reserva.
7. Se verificaron móvil y escritorio en ambos temas, la migración y su reversión con datos anteriores y el aislamiento entre dos talleres con Supabase Auth y PostgREST locales.

### Caso de aceptación

Los cuatro soportes de $4.600 con 10 % de descuento suman $16.560. Comisión del 15 %, IIBB del 3 % y cuatro cargos de $100 dejan $8.159,20 de ganancia prevista sobre un costo de $5.020. Confirmar $2.800 de materiales, 120 minutos de máquina a $400/h, 12 minutos manuales a $6.000/h, una falla de $1.840 y $1.000 de envío. Deben quedar $5.539,20 y un margen de 33,45 %. Al cobrar la mitad quedan $8.280 pendientes sin alterar la ganancia.

## Sprint 3 · Inventario y fallas

Implementado en `codex/sprint-3-inventario`. El inventario se activa por insumo. La migración se aplicó en Supabase luego de comprobar el flujo con dos talleres independientes en un entorno local.

1. **Regresión.** Comprobar recetas por tanda, reservas, reintentos, sustituciones y aislamiento por taller.
2. **Persistencia.** Mantener saldos físicos, reservas y movimientos. Confirmar la impresión o registrar una falla en una transacción.
3. **Insumos.** Registrar stock inicial, compras, ajustes con motivo y mínimos. Consultar disponibilidad e historial por material y color.
4. **Cotización y pedidos.** Conservar las cantidades de la calculadora y del catálogo. Mostrar materiales y faltantes antes de aceptar. Permitir aceptar con faltantes. Liberar las reservas al cancelar.
5. **Fallas.** Registrar motivo, impresora, tiempo, material perdido y necesidad de reimpresión. Corregir el consumo sugerido al terminar.
6. **Inicio.** Mostrar valor de reposición, alertas, pedidos afectados, gramos usados y pérdidas estimadas del mes.
7. **Verificación.** Se probó el flujo con datos ficticios en ambos temas y se verificó la integración con Supabase Auth y PostgREST locales.

### Caso de aceptación

Partir de 1.000 g de PLA negro, aceptar un pedido de 300 g y comprobar que queden 700 g disponibles. Registrar una falla de 80 g. Deben quedar 920 g físicos, 300 g reservados y 620 g disponibles. Confirmar la impresión por 300 g y verificar 620 g físicos y cero reservados. Al entregar, el saldo físico debe seguir en 620 g.

Las bobinas individuales, los QR, la conexión a impresoras y los límites por suscripción quedan para más adelante.

## Sprint 2 · Pedidos, clientes y cobros

Implementado en `codex/sprint-2-pedidos`. Permite seguir un trabajo desde la aceptación del presupuesto hasta la entrega y el cobro completo. Se verificó el recorrido con dos cuentas y talleres independientes en un entorno local con Supabase Auth y PostgREST.

### Punto de partida

Al cerrar el Sprint 1, «Lo aceptó» solo cambiaba el estado del presupuesto. Ya existían tablas para clientes, pedidos e ítems y un acumulado de dinero cobrado. Inicio consultaba las próximas cuatro entregas.

### Orden de implementación

1. **Pruebas de regresión y reglas.** Cubrir aceptación repetida y simultánea, presupuesto vacío, descuento, redondeo a centavos, seña solicitada, pagos parciales, anulación de un cobro y aislamiento entre talleres. Mantener las 42 pruebas previas.
2. **Del presupuesto al pedido.** Al pulsar «Lo aceptó», mostrar cliente, total y fecha de entrega para confirmar. Guardar la aceptación, el pedido y sus ítems en una transacción. Conservar cantidades, precios, descuento, costos conocidos y condiciones del canal acordadas. Garantizar un único pedido por presupuesto en la base. Un reintento abre el existente y un fallo revierte toda la operación. Ofrecer «Crear pedido» para presupuestos ya aceptados sin pedido. Proteger el presupuesto vinculado contra cambios que alteren el acuerdo o borren el vínculo.
3. **Tablero y ficha.** Adaptar el [diseño de Pedidos](diseno/direcciones-visuales/Pedidos.dc.html) a los componentes Día y Noche. Organizar los trabajos activos en Por imprimir, Imprimiendo y Para entregar. Permitir cambiar estado y fecha, ver los vencidos, entregar o cancelar con confirmación y consultar el historial. En móvil, usar una lista filtrable por estado. En Inicio, enlazar cada entrega a su pedido.
4. **Cobros.** Registrar monto, fecha, medio y concepto de cada movimiento. Evitar duplicados por reintento y cobros superiores al saldo, incluso simultáneos. Recalcular el acumulado en la misma transacción. Corregir errores mediante anulación con motivo. Al cancelar un pedido con cobros, conservar el historial y señalar el importe a revisar. Mostrar entregados con saldo en «Por cobrar».
5. **Clientes.** Buscar por nombre o contacto, elegir un cliente existente o crearlo y consultar su historial de presupuestos, pedidos y saldos. Usar el identificador del cliente para distinguir homónimos. Mantener los pedidos sin cliente separados de las fichas personales.
6. **Verificación.** Probar el recorrido en una preview aislada, en móvil y escritorio y en ambos temas. Verificar permisos por taller, migración sobre datos anteriores, guardado y reapertura, PDF y totales. Ejecutar pruebas, lint y compilación. Mantener la publicación separada de la revisión.

### Caso de aceptación

Usar cuatro piezas a $4.600, descuento del 10 % y seña solicitada del 50 %. El presupuesto suma $16.560 y pide $8.280 de seña.

| Acción | Estado de producción | Cobrado | Saldo |
| --- | --- | ---: | ---: |
| Aceptar dos veces y comprobar que hay un solo pedido | Por imprimir | $0 | $16.560 |
| Registrar la seña una vez | Por imprimir | $8.280 | $8.280 |
| Imprimir y pasar a entrega | Para entregar | $8.280 | $8.280 |
| Entregar antes del último pago | Entregado | $8.280 | $8.280 |
| Registrar el saldo y volver a abrir la ficha | Entregado | $16.560 | $0 |

Repetir con pago total anticipado. El pedido debe seguir en la cola de impresión aunque esté cobrado. Al modificar el catálogo, el importe acordado conserva su valor.

### Alcance

Empezar con pedidos originados en presupuestos y cobros registrados a mano. Dejar la creación directa de pedidos y la vista de calendario para evaluar después de probar el flujo principal. Las reservas de stock, las fallas, los pagos en línea y la conexión con impresoras quedan fuera de esta entrega.

## Sprint 1 · Cotización 3MF y guardado

Rama inicial `codex/cotizacion-3mf`. Las pruebas automatizadas usan datos sintéticos y PostgreSQL en memoria.

- [x] Reproducir la pérdida del desglose con una prueba de dos filamentos, cuatro piezas y packaging. Usar el [caso de control](BUSINESS_RULES.md).
- [x] Mantener gramos e índice de cada filamento al pasar del importador a la calculadora. Sumar el mismo índice entre placas. Permitir asociación manual al inventario y advertir precios faltantes.
- [x] Pedir unidades obtenidas y mostrar total y costo unitario. Distinguir cuatro copias de un producto de cuatro partes de un único producto. Al combinar placas, pedir el rendimiento del conjunto.
- [x] Mantener la entrada manual y la edición de datos incompletos. Si faltan placas laminadas, identificar el subtotal parcial. Mostrar purga y soportes solo cuando haya desglose confiable y evitar sumarlos dos veces.
- [x] Preservar materiales, tiempos, unidades, reserva aplicable, extras y precios de canal al guardar. Resolver cómo persistir extras manuales. Evitar productos parciales ante errores.
- [x] Comprobar el mismo importe en calculadora, catálogo reabierto y presupuesto del mismo canal. Probar descuento, cambio posterior del costo de reposición y un fallo de escritura.
- [x] Simular precios por volumen y descuento máximo para el objetivo del taller. Distinguir costos por pedido y por placa.

### Prueba manual de entrega

- [x] Probar en la vista previa local el recorrido desde un archivo de Bambu Studio hasta la generación del presupuesto en PDF. El usuario confirmó que recibió el PDF.
- [x] Comparar el esquema previo con Supabase, probar la migración y su reversión en PostgreSQL aislado y comprobar que el rol anónimo no pueda ejecutar las funciones de guardado.
- [ ] Validar la migración del sprint en un proyecto de Supabase de desarrollo aislado de producción.
- [ ] Completar el recorrido con una cuenta autenticada en ese entorno y una exportación real de Bambu Studio. Comparar los importes de la calculadora, el producto reabierto, el presupuesto y el PDF.

En una cuenta de desarrollo, importar una placa multicolor, asignar precios distintos, indicar cuatro piezas, agregar embalaje y guardar. Recargar la ficha desde el servidor y generar un presupuesto por cuatro unidades. Contrastar con la tabla de control. Repetir con una sola pieza, un proyecto parcialmente laminado y un insumo sin precio. Revisar ambos temas y pantalla angosta.

## Entregas posteriores propuestas

La validación con archivos reales de OrcaSlicer queda para más adelante y no condiciona el cierre del Sprint 1.

| Orden | Entrega | Cómo comprobar el resultado |
| --- | --- | --- |
| 4 | Rentabilidad y canales | Comparar lo previsto con lo cobrado y consumido, incluyendo envíos, financiación y publicidad cuando correspondan |
| 5 | Adquisición y suscripciones | Cotizar sin registro, guardar con cuenta, probar límites y conservar historial al cambiar de plan |
| 6 | Venta online | Publicar catálogo, compartir presupuesto, aceptar por enlace y consultar el estado del pedido |
| 7 | Producción y equipos | Asignar impresoras, estimar entregas, registrar mantenimiento y aplicar permisos por rol |
| 8 | Integraciones y recomendaciones | Evaluar conexión con máquinas, reposición, códigos QR e indicadores explicables con datos reales |

Antes de ampliar automatizaciones, observar talleres que completen y repitan el recorrido. Para la propuesta comercial, ver [Planes](PLANS.md).
