# Capora · Historial

## Sprint 1 · Cotización 3MF

- Se incorporaron una [guía para retomar el desarrollo](AGENTS.md), el [mapa técnico](ARCHITECTURE.md) y un [caso numérico de control](BUSINESS_RULES.md).
- Se documentaron el [producto](PRODUCT.md), las [prioridades](ROADMAP.md) y los [planes en evaluación](PLANS.md).
- Se incorporaron materiales por índice, selección de placas, revisión de datos incompletos, unidades por tanda, costos unitarios y simulación de volumen.
- Calculadora y catálogo comparten receta. Los extras, la tarifa eléctrica específica, la reserva y los precios se conservan al guardar. El presupuesto toma cantidad y canal, y mantiene las tasas históricas para nuevas cotizaciones.
- El guardado transaccional requiere [la migración de Sprint 1](app/supabase/migrations/20261215180816_cotizacion_3mf.sql), aplicada en Supabase el 15 de diciembre de 2026. Las funciones de guardado exigen sesión y membresía del taller. Se comprobó en PostgreSQL aislado la conservación de productos y presupuestos anteriores.
- La calculadora explica cómo exportar la placa en Bambu Studio si al guardar el proyecto faltan tiempo y gramos. El resumen conserva hasta tres decimales de peso.
- Pasaron 42 pruebas de siete archivos, ESLint y la compilación de Next. Se revisaron los componentes en Chrome con datos sintéticos a 320, 390 y 1440 px en ambos temas. Se verificaron un proyecto guardado y su placa exportada en la preview local, con el aviso en ambos temas a 390 y 1256 px. Queda la prueba autenticada en desarrollo.

## Base de la rama · a1d7c5d

La versión [a1d7c5d](https://github.com/MatiasCalvo98/capora-app/commit/a1d7c5d8b22b672379dbf8add3549a568c2f3eab) incluye presupuestos con PDF, estados y texto para WhatsApp, ajustes de contacto y marca propia para Pro.

Se ejecutaron 22 pruebas de cinco archivos en una copia aislada de los módulos de costos, análisis de producto, números, presupuestos y 3MF con Vitest 4.1.12. Quedan por comprobar la compilación completa, la interfaz y la persistencia en una base de desarrollo.
