# Capora · Reglas de cotización

Referencias actuales en [costos](app/src/lib/costos.ts), [análisis del producto](app/src/lib/calculo-producto.ts), [presupuestos](app/src/lib/presupuesto.ts) y [números](app/src/lib/numeros.ts).

## De placa a unidad

Trabajar en pesos en el motor. Convertir a centavos al escribir campos monetarios en centavos. Las cantidades de receta corresponden a toda la placa. Expresar tiempos de máquina y trabajo en minutos por separado.

1. Material de cada línea = gramos × precio de la presentación / gramos de la presentación.
2. Máquina por hora = amortización por hora + watts / 1000 × precio del kWh.
3. Base de impresión = suma de filamentos + horas de máquina × costo horario de máquina + horas manuales × valor hora de trabajo.
4. Impresión con reserva = base × (1 + reserva por fallas). Los otros insumos y el packaging quedan fuera de esa reserva.
5. Dividir impresión e insumos por las unidades obtenidas. El motor rechaza cantidades menores o iguales a cero. En el formulario del sprint se propone exigir enteros positivos.

## Precio por unidad

Llamamos I al costo unitario de impresión con reserva y S al resto de insumos por unidad. Las tasas se representan como proporciones, por ejemplo 0,15 para 15 %.

| Concepto | Cálculo |
| --- | --- |
| Precio directo | I × multiplicador + S × 1,30 |
| Sugerido de canal | (precio directo + cargo fijo) / (1 − comisión − IIBB), redondeado hacia arriba al múltiplo configurado en la función, por defecto $100 |
| Neto del canal | Precio cobrado × (1 − comisión − IIBB) − cargo fijo por unidad |
| Ganancia estimada | Neto − I − S |
| Multiplicador real | (neto − S × 1,30) / I, indefinido si I es cero |
| Ganancia por hora | Ganancia unitaria × unidades / horas de impresión de la placa |

Si comisión e IIBB suman 100 % o más, el motor rechaza el precio sugerido. Con tiempo nulo o negativo en minutos, la función de ganancia por hora devuelve cero. El indicador de rendimiento compara el multiplicador con el objetivo y el mínimo del taller con tolerancia del 1 %. Los valores de referencia son ×3 y ×2.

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

Aplicar el descuento al precio antes de descontar cargos del canal. El cargo fijo se aplica por unidad. La seña se redondea a pesos enteros sobre el total descontado. Saldo = total − seña. Los ítems sin costo conocido se cuentan aparte y su ganancia queda indeterminada. La seña solicitada no prueba que el cliente haya pagado.
