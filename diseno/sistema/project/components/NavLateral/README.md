# NavLateral

Panel de vidrio a la izquierda con el logotipo, las seis secciones y el taller activo.

- Estructura: `nav.cp-nav.cp-glass` con `aria-label="Principal"`, `cp-nav__brand` (isotipo 28 px y `capora`), ítems `a.cp-nav__item` y `cp-nav__foot`.
- Secciones, en este orden: Inicio, Catálogo, Presupuestos, Pedidos, Insumos, Ajustes.
- La sección activa lleva `aria-current="page"`: texto `ink`, peso 600 y fondo `glass-strong`. El resto va en `ink-muted`.
- Íconos de línea de 18 px, trazo 1.75, en `currentColor` (ver Iconografía en el README).
- Va sobre el fondo de capas. En pantallas angostas pasa a una barra inferior con los mismos íconos.
