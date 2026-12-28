# Capora · Planes de suscripción

## Sprint 9 · Oferta para la apertura

El inicio de la prueba de los talleres de la beta es una operación explícita posterior a la migración. La garantía comercial propuesta es de diez días desde el primer pago de los contratos nuevos. Se conservan las condiciones de los anteriores. Los avisos de bienvenida, vencimiento y paso a Maker se pueden desactivar. Ver [operación y cierre](app/supabase/APERTURA.md). Las condiciones del Sprint 8 describen el piloto.

Para preparar la oferta del Sprint 5B, consultar el [análisis de competidores, ejemplos y búsquedas pendientes en Meta](COMPETENCIA.md).

## Oferta vigente de Pro

Los importes se expresan en pesos argentinos. La preview permite simular el recorrido sin tarjeta. El cobro real requiere una configuración separada y pruebas del proveedor.

| Función | Maker · $0 | Pro · $22.000 al mes |
| --- | --- | --- |
| Calculadora y comparación pública | Sin límite | Sin límite |
| Archivos 3MF en la calculadora del taller | 10 por mes | Sin límite |
| Presupuestos y pedidos nuevos | 10 de cada uno por mes | Sin límite |
| Productos activos y clientes | 15 y 20 | Sin límite |
| Tienda y fotos | 5 publicaciones, 2 fotos por pieza | Publicaciones ilimitadas, 8 fotos por pieza |
| Difusión | Enlace y QR de tienda y producto, WhatsApp, identidad básica | También portada, color propio y opción de ocultar la marca de Capora |
| Ventas desde la tienda | Consultas individuales y encargos a medida, visitas y clics | También carrito, promociones, pedidos desde la bandeja y ranking por pieza |
| Impresoras activas y vínculos de Connect | 2 y 1 | Sin tope comercial, sujeto a compatibilidad |
| PDF | Con marca Capora | Logo propio opcional |
| Stock y planificación | Registro manual, consulta de cola | Reservas automáticas, tandas nuevas y calendario |
| Rentabilidad | Resumen, cobros y detalle por pedido | También rankings, análisis de fallas y alertas de margen |
| Historial y exportación | Sí | Sí |

En la rama del Sprint 8, los talleres de la beta reciben 14 días de Pro desde la migración. Los talleres nuevos empiezan al crearse. La prueba es por taller, sin tarjeta ni débito automático. Los períodos ya iniciados y las cortesías permanentes se conservan. El plan pago comienza al acreditarse la primera cuota, aunque queden días de prueba.

El titular recibe recordatorios dentro de Capora en los últimos 7, 3 y 1 días. Puede cerrar cada aviso y descargar el vencimiento para su calendario. Puede retomar un intento de pago pendiente o volver desde Maker. No se envían correos de recuperación.

La oferta Pro Founder ahorra $60.600 en seis meses (46% redondeado). Reserva hasta 100 lugares a $11.900 por mes durante seis cuotas. El precio del contrato se comprueba en el servidor. Tras la sexta cuota, la integración pide la baja de la renovación. Continuar a $22.000 exige una nueva autorización. Sin pago, al vencer el acceso el taller vuelve a Maker. Para el caso de 25 pedidos y $1.500 adicionales por pedido, la mejora hipotética es $25.600 el primer mes y $246.600 en doce meses con renovación.

El mes de uso cambia el día 1 en Argentina. Solo cuentan los 3MF laminados que se abren correctamente en la calculadora del taller. Cambiar de placa no vuelve a contar el archivo. La lectura es local. Se envía un identificador de operación. Se puede seguir cotizando a mano o usar la calculadora pública. Eliminar un presupuesto no reinicia su cupo.

Los registros históricos, las reservas vigentes y las conexiones existentes se conservan al bajar de plan. Se controlan nuevas altas y reactivaciones. El titular puede exportar el contenido del taller en JSON. Connect admite una A1 mini y una A1 o A1 Combo por PC Windows. La prueba local de suscripciones está separada del monitor instalado.

El código de referido se ingresa antes del primer pago. Si transcurren 30 días sin pedido de devolución, se acredita un mes a ambos talleres. El beneficio se canjea en Maker, sin renovación pendiente. La garantía registra solicitudes dentro de los primeros 7 días desde el primer pago y requiere revisión humana. Los contratos anteriores al lanzamiento conservan 30 días. La solicitud no cancela la renovación. Ver [operación y pruebas de suscripciones](app/supabase/SUSCRIPCIONES.md).

## Hipótesis anterior y opciones futuras

La siguiente comparación queda como antecedente. Studio, el plan anual y el catálogo público se evalúan más adelante.

| Función | Maker | Pro | Studio |
| --- | --- | --- | --- |
| Público | Primeras ventas | Maker que vende habitualmente | Taller con equipo |
| Impresoras / usuarios | 1 / 1 | 5 / 1 | Sin límite de máquinas / 5 |
| Calculadora manual | Ilimitada | Ilimitada | Ilimitada |
| Importaciones 3MF por mes | 5 | Ilimitadas | Ilimitadas |
| Productos / clientes | 15 / 15 | Ilimitados | Ilimitados |
| Presupuestos / pedidos nuevos por mes | 10 / 10 | Ilimitados | Ilimitados |
| Canales de venta | 1 | Ilimitados | Ilimitados |
| Inventario | Registro manual | Reservas y consumo | Igual que Pro |
| Presupuestos | PDF con marca Capora | Marca propia y enlace | Igual que Pro |
| Catálogo público | Sin catálogo público | 50 productos | Ilimitado |
| Producción | Seguimiento básico | Calendario manual y fallas | Planificación por capacidad y roles |
| Reportes | Básicos | Rentabilidad y alertas | Equipo, integraciones y automatizaciones |
| Exportar datos propios | Sí | Sí | Sí |

## Antes de publicar

Validar la disposición a pagar con talleres, el precio de renovación, las condiciones de la garantía, la propuesta anual y la incorporación futura de Studio. Confirmar la operación de Mercado Pago en un entorno de prueba independiente.
