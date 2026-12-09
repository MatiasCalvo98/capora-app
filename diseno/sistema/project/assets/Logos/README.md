# Logos

El isotipo de Capora: una C de nueve capas. Todas en tinta y la última en el color de marca.

- `capora-isotipo-tinta.svg`: para fondos claros (modo Día, papelería). Tinta `#0B0B0C` y la última capa en petróleo `#0E5E57`.
- `capora-isotipo-luz.svg`: para fondos oscuros, ya montado sobre un cuadrado Noche `#0A0910`. Capas en Luz `#F4F2FA` y la última en violeta `#A78BFA`.
- `capora-icono-app.svg`: ícono de app y favicon en modo Noche. La C "se imprime" de arriba hacia abajo: cuatro capas en la escala violeta (`capa-1` a `capa-4`) y cinco en Luz.
- `capora-icono-app-dia.svg`: el mismo ícono para el modo Día, con petróleo y tinta.

Dentro de la app, el isotipo se dibuja inline con `fill: var(--ink)` y la última capa con `var(--brand)`, así cambia solo con el modo. El logotipo es el isotipo más `capora` en Geist 600 (`letter-spacing: -0.045em`), escrito como texto: no hay archivo de logotipo con letras convertidas todavía.
