# Capora

Capa por capa, sabé cuánto te deja cada pieza.

Capora es una web app para talleres chicos de impresión 3D en Argentina: recetas por placa, costo de reposición, margen por canal (Mercado Libre, Mercado Pago, IIBB), avisos cuando sube un insumo y ganancia por hora de impresora. Este sistema define cómo se ve y cómo habla.

La dirección es **Noche**: casi negro, un solo violeta y vidrio ahumado sobre capas. Existe un modo **Día** con las mismas formas y petróleo en lugar de violeta. Los dos salen de los mismos tokens: cambiar `data-theme` entre `noche` y `dia` cambia todo.

## Principios

1. **Lo más claro es la acción.** Sobre negro, la luz guía. El botón principal usa `action` (Luz en Noche, Tinta en Día) con `shadow-action`. En una pantalla hay uno solo.
2. **Los números, en sólido.** Tablas, precios y cifras van sobre `surface`. El vidrio (`glass`) es para la navegación, los avisos, las tarjetas de resumen y la marca.
3. **Un solo color de marca.** `brand` es la marca y la ganancia. `alert` (ámbar) y `norinde-fg` (coral/rojo) aparecen solo para avisar algo. No hay colores decorativos.
4. **Vidrio solo sobre capas.** El desenfoque necesita algo detrás: el fondo de capas (`capa-1` … `capa-8`) o el resplandor (`glow`). Sobre un fondo liso, usá `surface`.

## Voz y contenido

- **Voseo rioplatense, directo y concreto.** "Cotizás una vez y lo volvés a vender con costos actualizados." No "usted", no "tú".
- **Primero el dato, después la explicación.** "El PLA negro subió 12%. 14 productos quedaron por debajo de tu margen objetivo."
- **Hablá en el idioma del taller:** placa, pieza, filamento, bobina, horas de impresora, seña, ML. No "SKU", "inventario de materia prima" ni "costo unitario estándar".
- **Números argentinos:** `$412.300` (punto de miles, sin decimales en pesos), `31%`, `3 h 20 min`, `128 g`. Cifras negativas con signo menos real: `−$50`.
- **Los estados de margen siempre llevan símbolo y palabra**, nunca solo color: `▲ Rinde 34%`, `● Justo 29%`, `▼ No rinde −4%`. Umbrales: rinde ≥ 30%, justo 15–30%, no rinde < 15%.
- **Botones con verbo y objeto:** "Nuevo presupuesto", "Revisar precios", "Ver catálogo". Nunca "OK" ni "Enviar".
- **Sin emojis** en la interfaz ni en la marca.

## Color

| Rol | Token | Noche | Día |
| --- | --- | --- | --- |
| Fondo | `bg` | `#0A0910` | `#F2F3F5` |
| Superficie de números | `surface` | `#121019` | `#FFFFFF` |
| Texto | `ink` | `#F4F2FA` | `#0B0B0C` |
| Texto secundario | `ink-muted` | `#A9A4B8` | `#4F535A` |
| Acción | `action` | `#F4F2FA` | `#0B0B0C` |
| Marca y ganancia | `brand` | `#A78BFA` | `#0E5E57` |
| Aviso | `alert` | `#FFC23C` | `#FFC23C` |
| No rinde | `norinde-fg` | `#FF8A80` | `#B42318` |

- Texto siempre `ink` o `ink-muted` sobre `bg`, `surface` o `glass`. `ink-subtle` solo para placeholders.
- `brand-text` para cifras positivas ("+18% vs. noviembre"). Nunca para texto largo.
- Los bordes de controles usan `line-strong` (3:1). `line` es solo para filetes entre filas.
- Las capas van en orden: `capa-1` arriba (la recién impresa, la más luminosa) hasta `capa-8` abajo (la más fría).

## Tipografía

**Geist** para todo el texto y **Geist Mono** para cada número que se compara: precios, márgenes, tiempos, pesos. Las dos se cargan desde Google Fonts.

- La marca se escribe en minúsculas, `capora`, en Geist 600 con `letter-spacing: -0.045em` (estilo `display`). En texto corrido se escribe "Capora".
- Un `h1` por pantalla. Las tarjetas usan `h2`.
- Las cifras de las tarjetas de número usan `number-xl`. En tablas, `number` alineado a la derecha.
- `label` (mono, mayúsculas, espaciado) es para piezas de marca, no para la app.

## Forma, vidrio y profundidad

- **La píldora es la forma de la marca:** botones, campos, etiquetas y las capas usan `radius-pill`. Los paneles usan `radius-lg` (tarjetas) o `radius-xl` (navegación, tarjeta de marca).
- **Vidrio:** `background: var(--glass)`, `backdrop-filter: var(--blur-glass)` (más `-webkit-backdrop-filter`), `border: 1px solid var(--glass-border)`, `box-shadow: var(--shadow-glass)`. Si cae sobre las capas claras y lleva un campo de texto, usá `glass-strong`.
- **Fondo de capas:** ocho píldoras apiladas (gap 12–14 px) que dibujan la C del isotipo, en `capa-1` … `capa-8`, sangrando por el borde derecho, con un `glow` detrás. Va una vez por pantalla, detrás de la navegación y los avisos, nunca detrás de una tabla.
- **Sombras:** `shadow-glass` para vidrio, `shadow-surface` para superficies sólidas y `shadow-action` solo en el botón principal.

## Isotipo y marca

El isotipo es una **C hecha de nueve capas** (píldoras de 3 unidades de alto en una grilla de 48). Todas van en `ink`, menos la última, que va en `brand`: es "la capa que deja ganancia". En el ícono de app la C se imprime de arriba hacia abajo: las cuatro capas de arriba en la escala de capas y las de abajo en Luz.

- Tamaño mínimo del isotipo: 16 px. Debajo de 24 px, todas las capas van en `ink`.
- El logotipo es el isotipo más `capora` en Geist 600, con un espacio de 0,25 × la altura del isotipo.
- No rotar, no cambiar el orden de colores, no poner el isotipo sobre las capas sin vidrio.

Los archivos están en el grupo **Logos**.

## Iconografía

Íconos de línea en grilla de 24 px, trazo `1.75`, uniones redondeadas, sin relleno, en `currentColor`. Formas simples y geométricas (casa, grilla de cuatro, hoja con esquina, caja, bobina como dos círculos, engranaje de rayos). A 18 px junto al texto `body-sm` en la navegación. No mezclar con íconos rellenos ni con emojis.

## Componentes

- **Boton:** principal (`action`), secundario (contorno `line-strong`) y fantasma.
- **EtiquetaMargen:** rinde, justo y no rinde, con símbolo y porcentaje.
- **TarjetaNumero:** cifra de resumen sobre vidrio, con nota.
- **Aviso:** banda de vidrio con punto `alert`, texto y una acción.
- **TablaCatalogo:** tabla de productos sobre `surface`.
- **NavLateral:** panel de vidrio con isotipo, secciones y taller.
- **CampoBusqueda:** campo píldora de vidrio con etiqueta accesible.

Todos usan clases `cp-*` de `components/bundle.css` y solo leen tokens: funcionan en Noche y en Día sin cambios.
