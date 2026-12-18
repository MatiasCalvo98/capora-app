# Tienda · Sprint 6A

Aplicar en desarrollo después de `20261217211500_suscripciones.sql`. La migración `20261218010000_tienda.sql` no publica productos existentes ni habilita por defecto ningún taller. El esquema `vidriera` queda fuera de los esquemas expuestos por PostgREST. Usar las cuatro funciones de `public` que delegan con permisos acotados. La app no requiere clave de servicio para la tienda.

## Operación

- El dueño configura el perfil en /tienda, publica las fichas y decide cuándo activar la tienda. El enlace /t/{slug} y los QR usan el dominio desde el que se copian. Cambiar el slug invalida enlaces anteriores. Un QR de loopback solo sirve en esa PC.
- Seleccionar filamentos copia nombres comerciales al formulario. Color y tamaño son opciones de venta. No cambian la receta ni el precio. El taller debe revisar el material antes de confirmar. Las existencias de materia prima no determinan si una pieza terminada está disponible.
- Una oferta sin fecha se mantiene hasta quitarla. El vencimiento es inclusivo en horario argentino. El descuento por cantidad se aplica por variante sobre el precio vigente. Se redondea a centavos por unidad. El servidor rechaza consultas con un precio distinto del vigente. WhatsApp prepara el mensaje, y solo el formulario genera una consulta en Capora.
- Confirmar con Pro crea cliente, presupuesto aceptado y pedido en una transacción. La reserva depende de los insumos con seguimiento de stock. No se crea un pago. Los encargos libres requieren costo y precio acordados. Sin receta no reservan materiales. Las métricas cuentan aperturas, clics, consultas y pedidos generados aunque luego se cancelen.
- Al bajar a Maker, se muestran hasta cinco fichas activas por fecha de creación y las primeras dos fotos. Quedan ocultas las promociones y la personalización avanzada. Revisar la ficha al volver a Pro si se editó con Maker.

## Imágenes y datos

Las fotos se optimizan en el navegador y se vuelven a codificar en el servidor como WebP de hasta 240 KB. Se almacenan en PostgreSQL separadas de las fichas. El GET comprueba permisos y devuelve respuestas privadas sin caché. Las referencias de clientes son privadas para el taller. Las cargas de catálogo sin usar se limpian en una carga posterior pasadas 24 horas. La exportación JSON contiene los identificadores de las fotos, sin los binarios.

Antes de abrir al público, medir el tamaño de la base y el tráfico, acordar la retención de consultas y adjuntos, verificar las cuotas y probar con dos cuentas en un entorno aislado. El formulario tiene un campo trampa y límites por teléfono y por taller. Para tráfico alto conviene limitar peticiones también en el ingreso y evaluar almacenamiento de objetos privado. Las métricas públicas son orientativas y no deduplican visitantes.

En beta se admiten hasta 50 adjuntos de consultas por taller cada 24 horas. Al alcanzar ese límite el visitante puede enviar el texto sin la foto. Las fotos de catálogo tienen un contador independiente. Para pausar una tienda, desmarcar la opción de publicación en el perfil. En caso de volver al despliegue anterior mantener las tablas y fichas privadas, revisar los permisos de las funciones públicas y conservar los pedidos ya generados.

## Regresión

Desde app, ejecutar `npm test`, `npm run lint` y `npm run build` con variables del entorno de desarrollo. Probar la navegación de las fichas, cambio de plan, despublicación, QR y permisos de foto sin sesión. Verificar que un reintento de confirmación no duplique el pedido. Revisar en ambos temas y anchos de pantalla.
