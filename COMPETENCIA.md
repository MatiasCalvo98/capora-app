# Capora · Competencia y próximos experimentos

Revisión del 17 de diciembre de 2026 para el Sprint 5B. Mercado inicial en Argentina. Se revisaron páginas públicas de las marcas. Las prestaciones y los precios son los que anuncian sus sitios. Quedan pendientes la prueba de sus productos y la revisión de anuncios en Meta.

## Qué probar primero

**¿Cuánto te dejó la última pieza que vendiste?** El primer público a probar es quien ya vende por WhatsApp o por un canal con comisión, cotiza a mano y duda de su margen. Puede responder esa pregunta antes de crear una cuenta o conectar una impresora.

1. **Revisar una venta.** Empezar con una pieza vendida. Permitir cambiar el precio y los costos, y mostrar por separado cuánto se cobró, cuánto costó y cuánto quedó por hora de máquina.
2. **Mejorar la próxima cotización.** Comparar venta directa y con comisión. Mostrar el precio necesario para conservar la ganancia, con el cálculo a la vista. Conservar la receta al registrarse.
3. **Seguir la misma pieza.** Llevarla del presupuesto al pedido, registrar una reimpresión y contrastar el resultado estimado con los costos confirmados. Mostrar por separado el saldo que falta cobrar.
4. **Dar una razón para volver.** Al cambiar el precio de una bobina, mostrar qué productos conviene revisar y permitir recotizar uno sin alterar los presupuestos acordados. Probar esta experiencia como motivo para elegir Pro.

### Ejemplo para una demostración breve

| Florero publicado a $12.500 | Resultado estimado |
| --- | ---: |
| Venta directa, con $5.440 de costos y $260 de reserva | $6.800 |
| Con 10 % de descuento y 15 % de comisión sobre lo cobrado | $3.862,50 |
| Con el mismo descuento y comisión, si además se reimprime la pieza | −$77,50 |

La reimpresión cuesta $4.200 y reemplaza la reserva de $260. En ese escenario, el precio de lista mínimo para conservar $6.800 de ganancia sería $21.491. Es un ejemplo editable, sin garantía de ahorro ni de que un cliente acepte ese precio. [Cálculo de Capora](app/src/lib/primera-cotizacion.ts) y [casos de control](app/src/lib/primera-cotizacion.test.ts).

## Qué aprender de cada marca

| Marca y fuente | Qué muestra su sitio | Qué probar en Capora |
| --- | --- | --- |
| [ProdManager](https://www.prodmanager.com.ar/impresion-3d.html) | Identifica pedidos dispersos, material desperdiciado y fechas inciertas. Ofrece prueba y contacto por WhatsApp. Profesional a $12.000 por mes durante seis meses y luego $25.000. | Recrear una consulta de precio que llega por WhatsApp y terminar con el PDF que se le enviaría al cliente. Mostrar la ayuda en el paso donde aparece la duda. |
| [LayerOps](https://layerops.com.ar/) | Sigue el mismo pedido por varias pantallas y permite simular precios sin registro. Starter a $15.000 por mes y Pro a $24.000. | Mantener una misma pieza, cantidades e importes durante toda la demostración. Terminar con el resultado y el saldo del pedido. |
| [Print Manager](https://printmanager.app/) | Muestra el tablero, explica qué modelos Bambu monitorea y ofrece siete días de Pro. Publica USD 15 por mes de lanzamiento. | Mostrar cómo una impresión independiente se asocia después a un pedido. Explicar antes de descargar que Connect requiere Windows y admite una A1 mini y una A1, incluida la Combo, por PC. La cotización funciona sin Connect. |
| [Printika Tools](https://printikatools.com/) | Combina calculadora, recursos educativos y soporte. Ofrece $18.000 por mes o $180.000 por año. | Enseñar con una guía breve dentro del cálculo. Explicar cuándo se reemplaza la reserva por una falla real y cómo repartir el costo de una placa entre varias piezas. |
| [Lere3D](https://www.lere3d.com.ar/) · [Planes](https://www.lere3d.com.ar/precios) | Tiene calculadoras por problema, material e impresora. Conserva la fórmula completa en su nivel gratuito y explica qué pasa al cancelar. El primer nivel pago cuesta $13.990 por mes. | Crear entradas específicas para comisión, margen por hora y precio por placa que usen el mismo cálculo. Mantener la precisión en Maker y explicar qué se conserva al bajar de plan. |

Los importes con $ están en pesos argentinos. Volver a consultar antes de definir precios. Hay diferencias de alcance, usuarios y promociones. La presencia de una función en otra web aporta una hipótesis, sin demostrar su impacto comercial.

## Investigación pendiente en Meta

Antes de preparar la primera campaña paga, abrir la [Biblioteca de anuncios de Meta](https://www.facebook.com/ads/library/) y empezar por Argentina y todas las categorías de anuncios. Buscar cada marca como anunciante y después por palabra clave. Si no aparece, repetir en todos los países y registrar el alcance de la búsqueda.

| Marca | Variantes para buscar | Identificación y precauciones | Estado |
| --- | --- | --- | --- |
| ProdManager | ProdManager, Prod Manager, prodmanager.com.ar | También ofrece [sistemas para otros rubros](https://www.prodmanager.com.ar/). Separar las piezas de impresión 3D. | Pendiente |
| LayerOps | LayerOps, Layer Ops, layerops.com.ar | [314 Technologies](https://layerops.com.ar/acerca) figura como desarrollador. Es una pista secundaria. | Pendiente |
| Print Manager | Print Manager, PrintManager, printmanager.app, Bambu Live | Confirmar que el destino sea el gestor de talleres 3D argentino. Excluir software de impresión en papel. | Pendiente |
| Printika Tools | Printika Tools, Printika 3D, printikatools.com, printika3d.com | La web enlaza a Printika 3D. Distinguir anuncios de herramientas y de servicios de impresión. | Pendiente |
| Lere3D | Lere3D, Lere 3D, lere3d.com.ar, @lere3d | Su sitio enlaza a [Instagram](https://www.instagram.com/lere3d). Distinguir las calculadoras del servicio para encargar piezas. | Pendiente |

Buscar también «calculadora impresión 3D», «cuánto cobrar impresión 3D», «costos filamento» y «gestión taller 3D» para detectar otras marcas. Verificar la página y el destino de cada aviso antes de atribuirlo. Guardar el identificador de página confirmado para futuras revisiones.

### Ficha por anuncio

- Fecha de consulta, país, búsqueda, página anunciante, ID de página, enlace e ID del anuncio.
- Inicio visible, estado, plataformas, formato, duración y variantes observadas.
- Qué se ve y escucha en los primeros tres segundos, problema, demostración y prueba que aporta.
- Precio, vigencia, condiciones, llamada a la acción, URL de destino y pasos hasta obtener el primer resultado.
- Qué hipótesis nos sugiere, cómo probarla con material propio de Capora y qué resultado medir.

Si una búsqueda queda vacía, registrar «sin resultados visibles» con fecha y filtros. La duración y el número de variantes no permiten deducir ventas, inversión, rentabilidad ni segmentación.

## Primeras piezas propias para contrastar

| Pregunta de apertura | Qué mostrar | Acción esperada |
| --- | --- | --- |
| «Vendiste a $12.500. ¿Cuánto te quedó después de reimprimir?» | Activar descuento, comisión y falla en el ejemplo del florero. | Calcular el margen de una pieza propia. |
| «Subió la bobina. ¿Qué precios tenés que revisar hoy?» | Modificar una bobina y mostrar el impacto en dos recetas y un presupuesto anterior intacto. | Guardar una receta y volver a cotizarla. |
| «¿Qué pedido está imprimiendo tu A1?» | Mostrar una placa en vivo, asociarla a un pedido y revisar el avance. | Consultar compatibilidad y vincular una máquina. |

Empezar con la primera idea. Comparar su apertura con «Imprimís sin parar. ¿Cuánto te queda?» manteniendo iguales el público, la oferta y la página de destino. Para una primera prueba en la web, comparar cotizaciones personalizadas por visita. Revisar también cuántos talleres guardan su primer producto y vuelven a usarlo.

Hoy [la medición de Capora](PRODUCT.md#medición-del-sprint-5a) permite observar el embudo agregado. Antes de adjudicar resultados a anuncios individuales, preparar medición por variante sin archivos, importes ni datos personales. Cuando existan cobros, evaluar también costo por taller pago y continuidad al segundo mes.
