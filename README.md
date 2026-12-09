# Capora

Web app para talleres chicos de impresión 3D en Argentina: recetas por placa, costos de reposición, margen por canal (Mercado Libre, Mercado Pago, IIBB), alertas cuando sube un insumo y ganancia por hora de impresora.

> Cotizás una vez, la guardás en tu catálogo y la volvés a vender con costos actualizados.

## Dirección visual elegida

**E · Noche** como modo principal y **D · Vidrio (petróleo)** como modo Día opcional.

- Fondo Noche `#0A0910`, superficies sólidas Grafito `#121019`, texto y acción Luz `#F4F2FA`.
- Un solo color de marca: Violeta `#A78BFA` (marca y "rinde"). Capas de `#C3B0FA` a `#2B1D5C`.
- Vidrio ahumado: `rgba(22,19,34,0.55)` + `blur(28px) saturate(160%)` + borde blanco al 10–12%.
- Señales: Ámbar `#FFC23C` solo avisos, Coral `#FF8A80` "no rinde".
- Tipografía: Geist (texto) y Geist Mono (números).
- Márgenes: rinde ≥ 30% ▲ · justo 15–30% ● · no rinde < 15% ▼.

Principios: lo más claro es la acción · los números van en sólido · un solo violeta.

## Archivos

- `diseno/direcciones-visuales/` — fuentes del canvas: direcciones A–E y las pantallas Noche (Catálogo, Ficha de producto, Presupuesto, Pedidos).
- `diseno/sistema/project/` — fuentes del sistema de diseño Capora (tokens, manual, componentes `cp-*`, logos).
- Canvas publicado: https://claude.ai/artifact/V41DbBSYuKVg3VLtUEt199
- Sistema de diseño publicado: https://claude.ai/artifact/PntfHeAUUUg3Yk9ZHXpzjf

## Próximos pasos

1. ~~Sistema de diseño Capora~~ (hecho).
2. ~~Pantallas: catálogo, ficha de producto con receta, presupuesto, pedidos~~ (hecho). Faltan Insumos y Ajustes.
3. ~~Base técnica~~: app en `app/` y modelo de datos (ver `STACK.md`). Falta la prueba de lectura de 3MF y conectar Supabase.
