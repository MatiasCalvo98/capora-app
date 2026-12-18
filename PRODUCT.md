# Capora · Producto

Capora ayuda a un taller de impresión 3D a responder tres preguntas antes de aceptar un trabajo. ¿Cuánto cuesta fabricar una unidad? ¿Cuánto queda después de los cargos del canal? ¿Cuánto rinde cada hora de máquina?

El público inicial son makers y talleres chicos de Argentina que cotizan por WhatsApp, venden por varios canales y necesitan actualizar precios cuando cambia el costo de reposición.

## Producción del taller

Quien imprime un regalo, un prototipo o una pieza de repuesto también necesita conocer sus horas y costos. Cada placa observada por Connect entra al historial sin exigir un cliente ni un pedido. El taller puede clasificarla después o asociarla a un pedido abierto. Una impresión personal cuenta en el uso de la máquina sin generar una venta.

El tablero reúne avance por máquina, avisos, cola y calendario. La persona a cargo inicia las impresiones desde su laminador, revisa las piezas y confirma los consumos. La primera integración admite una Bambu Lab A1 mini y una A1, incluida la Combo, por PC Windows.

## Recorrido de referencia

Una persona lamina cuatro soportes en una placa. Importa el 3MF, comprueba los gramos de cada material y asigna los precios de sus bobinas. Carga cuatro unidades, el tiempo manual y el embalaje. Compara la venta directa con otro canal, guarda la receta y le pasa un presupuesto al cliente. Al repetir el trabajo, puede actualizar el costo del catálogo sin alterar el acuerdo original.

Cuando el cliente acepta, el taller confirma la fecha de entrega, registra la seña recibida y sigue la impresión hasta la entrega. Si queda saldo, puede cobrarlo desde el pedido y consultar la cuenta del cliente.

## Funciones disponibles en la rama de desarrollo

| Área | Alcance observado en el código |
| --- | --- |
| Inicio | Primeros pasos, indicadores del catálogo, alertas de costo y próximas entregas |
| Calculadora | Entrada manual, lectura de 3MF, precios por canal y paso a catálogo o presupuesto |
| Catálogo | Recetas con varias líneas, unidades por placa y análisis por canal |
| Insumos y ajustes | Stock opcional, reservas, movimientos, mínimos, precios de reposición, máquinas y canales |
| Presupuestos | Ítems, cliente, descuento, seña, estados, PDF y texto para WhatsApp |
| Pedidos | Tablero, faltantes, consumo real, fallas, entregas, historial, cobros y saldos pendientes |
| Rentabilidad | Comparador y precio por ganancia deseada, resultados por pedido, gastos del taller, cobros y márgenes por período |
| Clientes | Búsqueda por nombre o contacto, presupuestos, pedidos y saldos por cliente |

## Cómo evaluar el producto

Medir el tiempo hasta la primera cotización, la proporción que guarda y reutiliza una receta y las diferencias de costo al reabrirla. Para los pedidos, medir conversión de presupuestos y entregas a tiempo. Distinguir las estimaciones del catálogo de los resultados efectivamente registrados.

Las hipótesis comerciales se documentan en [Planes](PLANS.md). Las prioridades de implementación están en [Roadmap](ROADMAP.md).

## Medición de adquisición y actividad

Desde la migración del Sprint 7A, consultar Actividad en [Capora Admin](app/supabase/ADMIN.md). Se reemplaza la medición por logs del Sprint 5A. La medición del navegador es aproximada, respeta Do Not Track y Global Privacy Control y usa una sesión aleatoria de 24 horas. Si se crea una cuenta, la primera visita puede asociarse al alta para medir campañas. No se envían archivos ni valores de las recetas.

- `visita` indica que se abrió la portada o la calculadora pública.
- `cotizacion` indica un cálculo válido al personalizar la cantidad, material, duración o precio. Ver el ejemplo precargado no cuenta.
- `continuar` indica que se conservó una receta para seguir con una cuenta. Se puede continuar también con el ejemplo.

La proporción de primeras cotizaciones sobre visitas describe el uso de la prueba. Para medir altas confirmadas y qué porcentaje de esos talleres guardó al menos un producto, usar esta consulta de solo lectura con acceso administrativo. Incluye productos archivados. Agrupa por fecha de alta en Argentina, por lo que las cohortes nuevas pueden seguir activándose. Estos agregados no atribuyen altas a visitas individuales.

```sql
with altas as (
  select tm.taller_id, min(u.email_confirmed_at) as alta
  from public.taller_miembros tm
  join auth.users u on u.id = tm.user_id
  where tm.rol = 'duenio' and u.email_confirmed_at is not null
  group by tm.taller_id
), primeros as (
  select taller_id, min(created_at) as guardado
  from public.productos group by taller_id
)
select (alta at time zone 'America/Argentina/Buenos_Aires')::date as dia,
       count(*) as talleres_confirmados,
       count(guardado) as talleres_con_producto,
       round(100.0 * count(guardado) / count(*), 1) as activacion_pct
from altas left join primeros using (taller_id)
group by 1 order by 1 desc;
```
