# TablaCatalogo

Tabla de productos sobre superficie sólida: nombre y receta a la izquierda, cifras en mono alineadas a la derecha.

- Estructura: `cp-table-card cp-surface`, encabezado `cp-table-card__head` con `h2` y un enlace fantasma, y `table.cp-table`.
- Columnas numéricas con clase `num` (Geist Mono, tabular, a la derecha). La columna de margen lleva una EtiquetaMargen.
- Debajo del nombre va la receta en `sub`: "Placa de 4 · PLA + PETG".
- Cifras negativas en `cp-negative` con signo menos real.
- Nunca sobre vidrio ni sobre las capas. En pantallas angostas, el contenedor scrollea en horizontal: no se esconden columnas de plata.
