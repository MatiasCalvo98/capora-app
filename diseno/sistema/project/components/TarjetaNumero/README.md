# TarjetaNumero

Un número de resumen grande sobre vidrio, con su rótulo arriba y una nota abajo.

- Estructura: `cp-kpi cp-glass` con `cp-kpi__label`, `cp-kpi__value` (Geist Mono 28 px, estilo `number-xl`) y `cp-kpi__note`.
- La nota es comparación o contexto ("+18% vs. noviembre", "82% de lo facturado"). Si es una variación positiva o un estado rinde, sumá `cp-positive` (`brand-text`). Si es negativa, `cp-negative`.
- Van en fila de 3 o 4 en el inicio, sobre el fondo de capas. Es la única excepción a "números en sólido": un solo número grande se lee bien sobre vidrio. Una tabla, nunca.
- El consumidor da el rótulo, el valor ya formateado ($412.300) y la nota.
