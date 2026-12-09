# EtiquetaMargen

Píldora que dice si un producto rinde, con símbolo, palabra y porcentaje: el color nunca va solo.

| Estado | Clase | Umbral | Símbolo |
| --- | --- | --- | --- |
| Rinde | `cp-chip cp-chip--rinde` | margen ≥ 30% | ▲ |
| Justo | `cp-chip cp-chip--justo` | 15% a 30% | ● |
| No rinde | `cp-chip cp-chip--norinde` | menos de 15% | ▼ |

Los umbrales son los valores por defecto; cada taller puede cambiar su margen objetivo, y la etiqueta se calcula contra ese objetivo. El porcentaje va en Geist Mono. Negativos con signo menos real (−4%). Va sobre `surface` (tablas, fichas), alineada a la derecha en columnas de margen.
