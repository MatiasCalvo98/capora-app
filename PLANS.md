# Capora · Planes de suscripción

## Estado actual

El tipo [Plan](app/src/lib/datos/tipos.ts) admite `gratis` y `pro`. El plan del taller interviene en la personalización del logo del presupuesto. La siguiente tabla es una hipótesis de producto. Los límites todavía requieren validación e implementación.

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

## Decisiones por validar

- Evaluar un nivel gratuito, dos pagos, prueba de Pro por 14 días sin tarjeta y opción anual. Validar precios con talleres antes de publicarlos.
- Definir cómo se cuentan las importaciones fallidas, las acciones repetidas y el reinicio mensual por taller. Al bajar de plan, preservar el historial y permitir exportarlo.
- Definir la equivalencia de Maker con `gratis` y la incorporación de Studio. Centralizar capacidades, aplicar límites en el servidor y probar permisos por taller antes de habilitar cobros.
