# Capora · Mapa técnico

La raíz contiene diseño y documentación. El proyecto ejecutable vive en [app](app/) y usa Next.js App Router, React, TypeScript, Tailwind, Supabase y Vitest. Consultá [package.json](app/package.json) y el lockfile para las versiones. El esquema versionado está en [migraciones](app/supabase/migrations/). Verificá el estado de cada base antes de aplicar cambios.

## Seguir una cotización

Las rutas de esta tabla son relativas a `app/src/`.

| Etapa | Archivo | Responsabilidad |
| --- | --- | --- |
| Interpretar archivo | `lib/tresmf.ts` | Descomprimir, leer metadatos, interpretar placas y sumar consumos por índice |
| Elegir placas | `app/(app)/calculadora/importar-3mf.tsx` | Presentar el desglose y pasar datos a la calculadora |
| Cotizar | `app/(app)/calculadora/calculadora.tsx` | Combinar entradas, parámetros del taller y precios |
| Guardar | `app/(app)/calculadora/acciones.ts` | Crear producto, líneas de receta y precios por canal |
| Reabrir | `lib/datos/leer.ts`, `lib/calculo-producto.ts` | Reconstruir el costo con insumos e impresora del taller |
| Calcular | `lib/costos.ts`, `lib/numeros.ts` | Reglas monetarias y conversión de entradas |
| Presupuestar | `lib/presupuesto.ts`, `lib/datos/presupuestos.ts` | Calcular líneas, descuentos, señas y saldos con costos registrados |
| Presentar | `lib/pdf/presupuesto-pdf.tsx`, `components/ui/` | Generar PDF y reutilizar componentes visuales |

## Dónde se pierde información en la versión inicial

`sumarPlacas` conserva consumos por índice. `DatosImportados` transmite el peso agregado, tiempo, nombre e impresora. La calculadora toma un único precio por gramo y divide por una unidad. El catálogo ya sabe calcular recetas con varias líneas.

`guardarComoProducto` crea el producto, luego una línea y finalmente los precios. Un fallo posterior a la primera inserción puede dejar registros incompletos. El importe adicional de la calculadora carece de línea propia en ese flujo.

## Dirección propuesta

Transportar consumos identificables hasta una receta común. Asociar cada uno con un insumo del taller sin asumir que un color determina el precio. Validar los datos al guardar y resolver producto, líneas y precios en una operación atómica. Evaluar una función transaccional de Postgres con permisos del usuario y políticas por taller. Probar tanto el camino exitoso como el rechazo de una línea inválida.

Consultar [reglas y ejemplo numérico](BUSINESS_RULES.md) y [criterios de aceptación](ROADMAP.md).
