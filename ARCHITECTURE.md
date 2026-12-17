# Capora · Mapa técnico

La raíz contiene diseño y documentación. El proyecto ejecutable vive en [app](app/) y usa Next.js App Router, React, TypeScript, Tailwind, Supabase y Vitest. Consultá [package.json](app/package.json) y el lockfile para las versiones. El esquema versionado está en [migraciones](app/supabase/migrations/). Verificá el estado de cada base antes de aplicar cambios.

## Seguir una placa

1. [Connect](connect/README.md) recibe reportes MQTT con TLS. [Registro](connect/registro.js) conserva el identificador de placa entre pausas y [enlace](connect/enlace.js) guarda lecturas pendientes por máquina con la credencial cifrada mediante DPAPI. El código LAN queda en la PC.
2. [POST /api/connect](app/src/app/api/connect/route.ts) acepta un canje o hasta 30 muestras. La RPC `telemetria` valida la credencial de esa impresora, bloquea su fila y descarta muestras repetidas o anteriores. Los secretos se comparan por hash. El monitor carece de acceso de lectura al taller.
3. La [migración de Producción](app/supabase/migrations/20261217130109_produccion_connect.sql) separa lecturas, placas, eventos y tandas. Las tablas públicas permiten lectura por pertenencia con RLS. Las escrituras de usuario pasan por `producir`. Solo el dueño puede emitir códigos o revocar accesos.
4. [Producción](app/src/app/(app)/produccion/) lee los datos del taller y actualiza la vista cada diez segundos salvo durante una edición. Las [funciones puras](app/src/lib/produccion.ts) calculan avance, capacidad y costo. Pedidos comparte las lecturas de cada pedido con Rentabilidad.
5. [El instalador](connect/windows/Instalador.cs) extrae el paquete y crea los accesos por usuario. [El monitor de bandeja](connect/windows/Monitor.cs) mantiene el proceso Node en segundo plano. La descarga se sirve desde la carpeta pública en desarrollo y desde `CAPORA_CONNECT_DESCARGA` en el entorno de distribución. El binario de prueba y los perfiles locales quedan fuera de Git.

## Seguir una cotización

Las rutas de esta tabla son relativas a `app/src/`.

| Etapa | Archivo | Responsabilidad |
| --- | --- | --- |
| Interpretar archivo | `lib/tresmf.ts` | Descomprimir, leer metadatos, interpretar placas y sumar consumos por índice |
| Elegir placas | `app/(app)/calculadora/importar-3mf.tsx` | Presentar el desglose y pasar datos a la calculadora |
| Cotizar | `app/(app)/calculadora/calculadora.tsx` | Editar materiales, parámetros y rendimiento del conjunto |
| Cotizar y simular | `lib/cotizacion.ts`, `lib/guardar-cotizacion.ts` | Armar la receta común y validar la vista previa con datos del servidor |
| Guardar | `app/(app)/calculadora/acciones.ts` | Crear producto, líneas de receta y precios por canal |
| Reabrir | `lib/datos/leer.ts`, `lib/calculo-producto.ts` | Reconstruir el costo con insumos e impresora del taller |
| Calcular | `lib/costos.ts`, `lib/numeros.ts` | Reglas monetarias y conversión de entradas |
| Presupuestar | `lib/presupuesto.ts`, `lib/datos/presupuestos.ts` | Calcular líneas, descuentos, señas y saldos con costos registrados |
| Presentar | `lib/pdf/presupuesto-pdf.tsx`, `components/ui/` | Generar PDF y reutilizar componentes visuales |

## Flujo de cotización

El navegador abre el archivo y transmite las placas elegidas con sus consumos por índice. La persona asigna cada bobina y define cuántas unidades vendibles obtiene. Para poder presupuestar con información parcial tiene que revisar y confirmar los datos. Las cotizaciones con máquina o precio manual se pueden presupuestar. Guardar una receta reutilizable requiere referencias al inventario y a una impresora activa.

La calculadora y la ficha llaman a `armarReceta` y `costoReceta`. Al guardar, el servidor reconstruye la cotización con los precios del taller y compara el resultado con la vista previa. Se conserva la tarifa eléctrica o la reserva específica cuando difieren del taller. Una tarifa nula sigue la configuración del taller. Los extras manuales se expresan en centavos por tanda y se editan en la ficha.

## Persistencia y pruebas

La [migración de cotización](app/supabase/migrations/20261215180816_cotizacion_3mf.sql) requiere las tres anteriores. Agrega `guardar_cotizacion` y `crear_presupuesto`, funciones transaccionales con los permisos de quien realiza la operación. El guardado depende de esta migración. Las políticas restrictivas verifican las referencias entre tablas. Los presupuestos nuevos registran las condiciones del canal. Los anteriores conservan su cálculo con las condiciones disponibles.

En la base de producción, las tres migraciones anteriores ya estaban reflejadas en el esquema y no figuraban en el historial de Supabase. La primera versión registrada es `20261215180816`. Antes de automatizar futuros despliegues, reconciliar el historial con el esquema para evitar ejecutar de nuevo los scripts iniciales.

Desde `app`, `npm test` ejecuta también [las pruebas de integración](app/src/lib/persistencia.test.ts) con PGlite. Recrean el esquema completo en memoria, con sustitutos locales de Auth y Storage. Para la verificación final hay que probar las rutas autenticadas y las funciones RPC en un proyecto de desarrollo independiente.

## Seguimiento de pedidos

La [migración de pedidos](app/supabase/migrations/20261215205331_pedidos_clientes_cobros.sql) se aplica después de la de cotización. Numera los pedidos anteriores por taller y conserva sus importes cobrados sin inventar movimientos históricos. La función pública `operar_pedido` llama a la función privada que verifica la sesión y la membresía, bloquea el presupuesto o pedido y guarda cada operación en una transacción. Las restricciones y los disparadores protegen el acuerdo y las referencias entre talleres.

Las [lecturas](app/src/lib/datos/pedidos.ts) alimentan Inicio, Pedidos y Clientes. Las [reglas de presentación](app/src/lib/pedidos.ts) separan el estado de producción de los importes pendientes. Las [acciones de pedidos](app/src/app/(app)/pedidos/acciones.ts) validan el formulario antes de llamar a la base.

## Inventario

La [migración de inventario](app/supabase/migrations/20261215215337_inventario_fallas.sql) sigue a Pedidos. Mantiene los insumos anteriores sin seguimiento hasta que el taller indique su stock inicial. Los presupuestos previos quedan sin desglose de materiales. Los pedidos que carecen de reserva admiten consumo manual mientras estén por imprimir o imprimiendo.

La tabla privada `capora_privada.operaciones_stock` conserva las claves de reintento. Tiene RLS activo sin políticas de acceso directo. Los roles `anon` y `authenticated` carecen de permisos sobre esa tabla. La función privada de inventario la usa después de comprobar la membresía del taller.

La base conserva la receta de cada ítem, reserva al crear el pedido y libera al cancelar o terminar. La función `operar_inventario` valida membresía y claves de reintento. Bloquea primero el pedido y procesa los insumos en orden estable. Una falla y su merma se guardan juntas. El consumo final y el paso a entrega también.

Las [lecturas de inventario](app/src/lib/datos/inventario.ts) alimentan Inicio, Insumos, Presupuestos y Pedidos. El [cálculo de disponibilidad](app/src/lib/inventario.ts) usa milésimas de la unidad del insumo. Los [formularios](app/src/app/(app)/insumos/inventario-acciones.ts) validan las entradas antes de llamar a la función de base de datos.

Consultar [reglas y ejemplo numérico](BUSINESS_RULES.md) y [criterios de aceptación](ROADMAP.md).

## Rentabilidad

- [Motor](app/src/lib/rentabilidad.ts) y [canales](app/src/lib/costos.ts) calculan costos, proyecciones por tramo, agregados, rankings y fechas de gastos. [Lectura](app/src/lib/datos/rentabilidad.ts) pagina por taller y limita los cobros a sus pedidos.
- [Migración](app/supabase/migrations/20261216020029_rentabilidad_canales.sql) posterior a Inventario. Aplicar antes de desplegar el código que solicita `reserva_centavos`. Los presupuestos nuevos congelan `canales.extras` y la reserva por unidad. Los resultados guardan las tarifas históricas con un trigger. Las tablas `pedido_resultados` y `gastos_taller` tienen RLS y permisos de actualización por columna.
- [Ficha](app/src/app/(app)/pedidos/rentabilidad.tsx), [tablero](app/src/app/(app)/rentabilidad/page.tsx) y [comparador](app/src/components/app/comparador.tsx) comparten el motor. Los costos son internos y quedan fuera del PDF.
