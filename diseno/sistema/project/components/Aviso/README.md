# Aviso

Banda de vidrio que avisa algo que pide una acción: subió un insumo, quedó una seña sin cobrar, un producto dejó de rendir.

- Estructura: `cp-aviso cp-glass` con `cp-aviso__dot` (`alert`), `cp-aviso__text` y un `cp-btn--secondary cp-btn--sm`.
- Texto: primero el hecho en `<strong>`, después la consecuencia. "El PLA negro subió 12%. 14 productos quedaron por debajo de tu margen objetivo."
- Uno por pantalla, arriba de las tarjetas de número. Si hay varios, mostrá el más urgente y un contador.
- El punto es la única aparición del ámbar: no lo uses en otro lado de la misma pantalla.
