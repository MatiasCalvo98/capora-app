# Capora · Reglas de cotización

Referencias actuales en [costos](app/src/lib/costos.ts), [análisis del producto](app/src/lib/calculo-producto.ts), [presupuestos](app/src/lib/presupuesto.ts) y [números](app/src/lib/numeros.ts).

## Producción y trabajos independientes

- La tasa de fallas es la cantidad de placas fallidas dividida por la suma de finalizadas y fallidas. Si no hay resultados evaluables, no se muestra una tasa. Una placa cancelada o interrumpida conserva tiempo y material, sin sumar unidades terminadas ni fallas.
- El código de cancelación de Bambu cierra la placa incluso si el firmware luego borra el código. Si llega tarde, conserva el instante de cierre. El taller puede marcar como cancelada una falla o interrupción sin merma registrada. Esa corrección queda en la actividad y no actúa sobre la impresora.
- Se puede excluir de las estadísticas una placa independiente cerrada y volver a incluirla. Queda en el historial con sus costos originales. No se revierten consumos. Para vincularla a un pedido primero hay que volver a incluirla.
- Cada inicio observado crea una placa sin clasificar. La cola sugiere la próxima tanda de esa máquina. Solo una elección explícita asocia la placa a una tanda o un pedido. Vincular un pedido por imprimir lo pasa a imprimiendo. Desvincular requiere revisar su estado manualmente. El fin de una placa no cierra ni entrega el pedido.
- El avance estimado suma unidades terminadas y unidades en curso ponderadas por porcentaje de placa, dividido por las unidades pedidas, con tope de 100 %. Se excluyen fallas e interrupciones. Las tandas de pedidos cerrados se excluyen de la agenda. El calendario supone operación continua por máquina y marca tiempos inciertos ante una pausa o pérdida de señal.
- La duración observada suma intervalos de hasta 60 segundos desde la primera lectura, con las pausas descontadas. Si el monitoreo empezó tarde, el valor es parcial. Energía y desgaste se estiman con las tarifas al inicio. El filamento requiere insumo y gramos ingresados. Los totales de uso no generan ingresos ni gastos comerciales automáticos.
- Una placa independiente terminada permite confirmar el consumo una sola vez. Después solo se puede corregir el destino independiente. Para una venta hay que vincular antes de confirmar. El pedido conserva su propio circuito de consumo. Sus fallas se registran como merma manteniendo la reserva para reimprimir.

## De placa a unidad

Trabajar en pesos en el motor. Convertir a centavos al escribir campos monetarios en centavos. Las cantidades de receta corresponden a toda la placa. Expresar tiempos de máquina y trabajo en minutos por separado.

1. Material de cada línea = gramos × precio de la presentación / gramos de la presentación.
2. Máquina por hora = amortización por hora + watts / 1000 × precio del kWh.
3. Base de impresión = suma de filamentos + horas de máquina × costo horario de máquina + horas manuales × valor hora de trabajo.
4. Impresión con reserva = base × (1 + reserva por fallas). Los otros insumos y el packaging quedan fuera de esa reserva.
5. Dividir impresión e insumos por las unidades obtenidas. El motor rechaza cantidades menores o iguales a cero. El formulario exige enteros positivos. Una tanda puede contener varias placas. Se indican unidades terminadas, aunque cada una requiera varias partes.

### Desgaste de la máquina

El desgaste por hora puede ingresarse directamente o estimarse dividiendo el valor de la impresora más el total previsto de repuestos por las horas de uso elegidas para recuperar la inversión. El ejemplo de $920.000, 4.200 horas y 5 % de repuestos da $230/h. Son supuestos editables. Ese porcentaje se aplica una vez al valor de la impresora y es independiente de la reserva por fallas de cada placa. Si sólo se quieren cubrir repuestos, se puede poner $0 de valor de impresora y cargar los repuestos en pesos.

Una impresora guardada conserva su tarifa, incluso si es cero. La simulación cambia la cotización actual. Guardar en la impresora actualiza el costo de reposición de las recetas vinculadas. Antes de guardar un producto, la tarifa debe coincidir con la registrada en la impresora.

## Precio por unidad

Llamamos I al costo unitario de impresión con reserva y S al resto de insumos por unidad. Las tasas se representan como proporciones, por ejemplo 0,15 para 15 %.

| Concepto | Cálculo |
| --- | --- |
| Precio directo | I × multiplicador + S × 1,30 |
| Sugerido de canal con cargos | Primer múltiplo de $100 cuyo neto cubra el precio directo, revisando cada tramo |
| Neto del canal | Precio cobrado × (1 − comisión − IIBB − financiación − publicidad) − cargo del tramo − envío − otros |
| Ganancia estimada | Neto − I − S |
| Multiplicador real | (neto − S × 1,30) / I, indefinido si I es cero |
| Ganancia por hora | Ganancia unitaria × unidades / horas de impresión de la placa |

Si los porcentajes del canal suman 100 % o más, el motor rechaza el precio sugerido. Con tiempo nulo o negativo en minutos, la función de ganancia por hora devuelve cero. El indicador de rendimiento compara el multiplicador con el objetivo y el mínimo del taller con tolerancia del 1 %. Los valores de referencia son ×3 y ×2.

## Caso de control para el sprint

Una placa de cuatro piezas usa 100 g a $18.000/kg y 20 g a $30.000/kg. Dos horas de máquina a $400/h y 12 minutos manuales a $6.000/h llevan la base a $4.400. Con 5 % de reserva son $4.620. Agregar $400 de packaging por placa.

| Resultado esperado | ARS |
| --- | ---: |
| Costo completo de placa | 5.020 |
| Impresión por pieza | 1.155 |
| Packaging por pieza | 100 |
| Costo por pieza | 1.255 |
| Precio directo a ×3 | 3.595 |
| Sugerido con 15 % de comisión, 3 % de IIBB y $100 fijos | 4.600 |
| Ganancia por pieza a ese precio de canal | 2.417 |
| Ganancia por hora de máquina | 4.834 |

Al reabrir el producto con los mismos parámetros se espera el mismo costo. Si se actualiza el precio de un insumo, el catálogo recalcula el costo de reposición. Comparar por separado el precio sugerido y el precio de venta guardado.

## Presupuestos

Aplicar el descuento al precio antes de descontar cargos del canal. El cargo fijo se aplica por unidad. El total se redondea a centavos después de sumar los ítems y aplicar el descuento. La seña se redondea a pesos enteros sobre ese total y se limita al importe del pedido. El saldo previsto en el presupuesto supone que se pagará esa seña. Los ítems sin costo conocido se cuentan aparte y su ganancia queda indeterminada.

## Pedidos y cobros

Cada presupuesto enviado o aceptado con ítems y total positivo puede originar un único pedido. El pedido conserva cantidades, precios, costos conocidos, descuento, seña solicitada y condiciones comerciales. Los cambios posteriores del catálogo no alteran el acuerdo. La ficha del cliente se identifica por su ID dentro del taller, incluso si hay homónimos.

El saldo real es el total menos los cobros vigentes. Pedir una seña no acredita un pago. Cada cobro lleva fecha, medio, concepto y clave de reintento. Un reintento idéntico se registra una sola vez. El monto debe ser positivo y como máximo igual al saldo. Para corregir un cobro se anula con motivo y se conserva el movimiento original.

La entrega y el cobro son independientes. Un pedido pagado por adelantado sigue en producción. Un pedido entregado con saldo sigue en «Por cobrar». Al cancelar se conserva el historial, se excluye el pedido de las cuentas por cobrar y se señala el dinero recibido para revisarlo.

## Inventario y fallas

- Activar un insumo con la cantidad física que queda y un mínimo en g, u o ml. Cambiar un precio no agrega stock. Una compra puede actualizar el precio de la presentación además de aumentar el stock por la cantidad ingresada. Los ajustes suman o restan la diferencia respecto del saldo y requieren motivo.
- Al presupuestar se guarda el consumo por tanda. Si cambia la cantidad, se redondea hacia arriba el número de tandas de cada línea. Se suman los materiales con el mismo identificador. Un insumo ingresado solo con precio manual carece de una referencia de inventario.
- El stock disponible es el físico menos las reservas activas. Un presupuesto no reserva hasta aceptarse. La aceptación reserva los insumos con control activo aunque falten existencias. Para señalar qué pedidos requieren reposición se da prioridad a las reservas más antiguas. Avisar si el disponible alcanza el mínimo o queda por debajo.
- Al terminar la impresión se confirman los consumos reales y se liberan todas las reservas del pedido. El taller puede sustituir materiales indicando cero en el original y la cantidad real del otro. El físico nunca puede ser negativo. Al cancelar solo se liberan reservas pendientes. Entregar o cobrar no mueve stock.
- Una falla descuenta la merma inmediatamente. Indicar que hace falta reimprimir conserva el mismo compromiso de material. Si no se reimprime, se puede ajustar el consumo final o cancelar el pedido. El precio acordado y el porcentaje de cobertura de la cotización se conservan.
- Pérdida estimada = materiales registrados al precio vigente + horas perdidas × (amortización por hora + watts × precio del kWh / 1.000). Si falta un precio, marcar el costo incompleto. El mes se determina en Argentina. El consumo mensual de filamento suma impresiones y fallas en gramos, excluyendo compras, ajustes y embalaje.

## Simulación de volumen

Para una cantidad Q y un rendimiento U se consideran Q/U tandas, redondeando hacia arriba. Se computa el costo completo de la última tanda aunque sobren piezas. El extra por pedido se suma una sola vez a los insumos, fuera de la reserva y con 30% de recargo para calcular el objetivo. La simulación es independiente de la receta y del presupuesto.

El descuento máximo se calcula comparando el precio de lista con el mínimo exacto que cubre el multiplicador objetivo, incluidos cargos e impuestos. Se trunca hacia abajo a centésimas de porcentaje. Si el mínimo supera el precio de lista se indica el precio necesario. Para cuatro soportes a $4.600, sin extras de pedido, el máximo es 2,04%.

La venta directa se guarda en centavos. En canales con cargos se redondea el sugerido hacia arriba a múltiplos de $100. Cambiar costos de reposición modifica el sugerido del catálogo. El precio de venta guardado y los costos de ítems ya presupuestados se conservan.

## Rentabilidad del taller

- El cargo fijo base se reemplaza al alcanzar cada uno de hasta tres umbrales crecientes. Se usa el precio unitario con descuento. El simulador inverso busca el primer centavo viable por tramo. Para volumen se prueban los pasos de 0,01 % de descuento. Un aumento de cargo puede hacer que un descuento intermedio pierda el objetivo.
- Los importes comerciales reales se cargan por pedido completo. Un campo vacío conserva el cálculo con las condiciones históricas. Cero reemplaza el cargo. Al cancelar se toman únicamente los importes expresos y los costos incurridos.
- El costo confirmado contiene materiales de la impresión correcta, extras, energía, desgaste y trabajo manual. El consumo con precio de inventario es una sugerencia que el taller debe completar. Las tarifas se guardan al registrar el resultado y al cambiar de máquina se actualiza su tarifa. La falla ya incluye material y tiempo de máquina perdidos. Al confirmar se elimina la reserva prevista.
- Antes de confirmar se muestra una estimación. Si hubo pérdidas y se conoce la reserva, se reemplaza por las pérdidas. Si falta el desglose histórico, un costo de línea o el precio de una falla, la ganancia queda pendiente. Los cancelados sin confirmar muestran los costos conocidos.
- Las fechas son de Argentina. Ventas y costos se computan al cerrar el pedido. La evolución de fallas usa el momento del incidente. Cobrado suma pagos vigentes por fecha de pago, incluso señas. Por cobrar muestra el saldo actual de lo entregado en el período.
- Los gastos mensuales se imputan completos en el día de origen o el último día disponible del mes. La fecha de fin es inclusiva. Para cambiar el importe se termina la serie y se crea otra. Anular elimina todas las ocurrencias de los informes.
- El margen del taller divide la ganancia después de gastos por las ventas. La ganancia por hora usa minutos de máquina correctos y perdidos, solo con costos confirmados. Los rankings toman entregas con resultado conocido antes de gastos generales. En pedidos mixtos se prorratean ganancia y minutos por participación en la venta.
