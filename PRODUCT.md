# Capora · Producto

Capora ayuda a un taller de impresión 3D a responder tres preguntas antes de aceptar un trabajo. ¿Cuánto cuesta fabricar una unidad? ¿Cuánto queda después de los cargos del canal? ¿Cuánto rinde cada hora de máquina?

El público inicial son makers y talleres chicos de Argentina que cotizan por WhatsApp, venden por varios canales y necesitan actualizar precios cuando cambia el costo de reposición.

## Recorrido de referencia

Una persona lamina cuatro soportes en una placa. Importa el 3MF, comprueba los gramos de cada material y asigna los precios de sus bobinas. Carga cuatro unidades, el tiempo manual y el embalaje. Compara la venta directa con otro canal, guarda la receta y le pasa un presupuesto al cliente. Al repetir el trabajo, puede actualizar el costo del catálogo sin alterar el acuerdo original.

El [primer sprint](ROADMAP.md) cubre los pasos de este recorrido que todavía se pierden al pasar de una pantalla a otra.

## Estado al iniciar la rama

| Área | Alcance observado en el código |
| --- | --- |
| Inicio | Primeros pasos, indicadores del catálogo y alertas de costo |
| Calculadora | Entrada manual, lectura de 3MF, precios por canal y paso a catálogo o presupuesto |
| Catálogo | Recetas con varias líneas, unidades por placa y análisis por canal |
| Insumos y ajustes | Precios de reposición, máquinas, canales y parámetros de costos |
| Presupuestos | Ítems, cliente, descuento, seña, estados, PDF y texto para WhatsApp |
| Pedidos | Pantalla en construcción |

## Cómo evaluar el producto

Medir el tiempo hasta la primera cotización, la proporción que guarda y reutiliza una receta y las diferencias de costo al reabrirla. Cuando existan pedidos, medir conversión de presupuestos, entregas a tiempo y diferencia entre ganancia prevista y real. Distinguir las estimaciones del catálogo de los resultados efectivamente registrados.

Las hipótesis comerciales se documentan en [Planes](PLANS.md). Las prioridades de implementación están en [Roadmap](ROADMAP.md).
