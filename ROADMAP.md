# Capora · Prioridades de desarrollo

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
| 2 | Pedidos, clientes y cobros | Aceptar un presupuesto una sola vez, asignar fecha y seguir producción y pagos por separado |
| 3 | Inventario y fallas | Reservar material, liberar al cancelar, registrar merma y descontar consumo real sin duplicados |
| 4 | Rentabilidad y canales | Comparar lo previsto con lo cobrado y consumido, incluyendo envíos, financiación y publicidad cuando correspondan |
| 5 | Adquisición y suscripciones | Cotizar sin registro, guardar con cuenta, probar límites y conservar historial al cambiar de plan |
| 6 | Venta online | Publicar catálogo, compartir presupuesto, aceptar por enlace y consultar el estado del pedido |
| 7 | Producción y equipos | Asignar impresoras, estimar entregas, registrar mantenimiento y aplicar permisos por rol |
| 8 | Integraciones y recomendaciones | Evaluar conexión con máquinas, reposición, códigos QR e indicadores explicables con datos reales |

Antes de ampliar automatizaciones, observar talleres que completen y repitan el recorrido. Para la propuesta comercial, ver [Planes](PLANS.md).
